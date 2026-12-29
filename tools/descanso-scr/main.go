// PokeRanch: descanso de tela do Windows (.scr). Abre o rancho em modo descanso, uma janela
// WebView2 sem borda em cada monitor (cada um com outro mapa), e fecha ao mexer o mouse
// ou apertar uma tecla. Com /lock, bloqueia o Windows ao fechar.
package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

const endereco = "https://piedrooh.github.io/trainer-timeline/rancho.html?descanso&i=%d"

var (
	user32            = syscall.NewLazyDLL("user32.dll")
	pSetWindowLongPtr = user32.NewProc("SetWindowLongPtrW")
	pSetWindowPos     = user32.NewProc("SetWindowPos")
	pSetDPIAware      = user32.NewProc("SetProcessDPIAware")
	pMessageBox       = user32.NewProc("MessageBoxW")
	pShowCursor       = user32.NewProc("ShowCursor")
	pEnumMonitors     = user32.NewProc("EnumDisplayMonitors")
	pGetMonitorInfo   = user32.NewProc("GetMonitorInfoW")
	pLockWorkStation  = user32.NewProc("LockWorkStation")
	pPostQuitMessage  = user32.NewProc("PostQuitMessage")
)

type rect struct{ L, T, R, B int32 }
type monInfo struct {
	Size          uint32
	Monitor, Work rect
	Flags         uint32
}

func aviso(t string) {
	a, _ := syscall.UTF16PtrFromString(t)
	b, _ := syscall.UTF16PtrFromString("PokeRanch")
	pMessageBox.Call(0, uintptr(unsafe.Pointer(a)), uintptr(unsafe.Pointer(b)), 0x40)
}

// monitores devolve a área de cada tela, a principal primeiro.
func monitores() []rect {
	var l []rect
	cb := syscall.NewCallback(func(h, hdc, r, lp uintptr) uintptr {
		mi := monInfo{Size: uint32(unsafe.Sizeof(monInfo{}))}
		pGetMonitorInfo.Call(h, uintptr(unsafe.Pointer(&mi)))
		if mi.Flags&1 != 0 {
			l = append([]rect{mi.Monitor}, l...)
		} else {
			l = append(l, mi.Monitor)
		}
		return 1
	})
	pEnumMonitors.Call(0, 0, cb, 0)
	return l
}

func main() {
	args := strings.ToLower(strings.Join(os.Args[1:], " "))
	switch {
	case strings.HasPrefix(args, "/p"):
		return // miniatura da janela de configurações: não desenha nada
	case strings.HasPrefix(args, "/c"):
		aviso("O PokeRanch não tem configurações.\nCada monitor mostra uma área, que troca sozinha. Fecha quando você mexe o mouse ou aperta uma tecla.\nPrecisa de internet na primeira vez; depois funciona com o que ficou guardado.")
		return
	}
	trava := strings.Contains(args, "/lock")
	pSetDPIAware.Call()
	dados := filepath.Join(os.Getenv("LOCALAPPDATA"), "PokeRanchScreensaver")
	telas := monitores()
	if len(telas) == 0 {
		telas = []rect{{0, 0, 1920, 1080}}
	}
	var vistas []webview2.WebView
	for i, m := range telas {
		w := webview2.NewWithOptions(webview2.WebViewOptions{
			DataPath:      dados,
			AutoFocus:     i == 0,
			WindowOptions: webview2.WindowOptions{Title: "PokeRanch", Width: 1280, Height: 720},
		})
		if w == nil {
			if i == 0 {
				aviso("Não consegui abrir o PokeRanch: falta o Microsoft Edge WebView2 neste PC.")
				return
			}
			continue
		}
		hwnd := uintptr(w.Window())
		pSetWindowLongPtr.Call(hwnd, uintptr(^uintptr(15)), 0x80000000|0x10000000) // GWL_STYLE = WS_POPUP | WS_VISIBLE
		pSetWindowPos.Call(hwnd, ^uintptr(0), uintptr(m.L), uintptr(m.T), uintptr(m.R-m.L), uintptr(m.B-m.T), 0x0020|0x0040)
		w.Bind("sairDescanso", func() { pPostQuitMessage.Call(0) })
		w.Init(`(function(){var p=null,t0=Date.now(),sai=function(){if(Date.now()-t0>1500)window.sairDescanso();};
addEventListener('mousemove',function(e){if(!p){p=[e.screenX,e.screenY];return;}if(Math.abs(e.screenX-p[0])+Math.abs(e.screenY-p[1])>10)sai();},true);
['keydown','mousedown','wheel','touchstart'].forEach(function(n){addEventListener(n,sai,true);});})();`)
		w.Navigate(fmt.Sprintf(endereco, i))
		vistas = append(vistas, w)
	}
	pShowCursor.Call(0)
	vistas[0].Run() // um só laço de mensagens atende todas as janelas
	for _, w := range vistas {
		w.Destroy()
	}
	if trava {
		pLockWorkStation.Call()
	}
}
