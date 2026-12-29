// PokeRanch: descanso de tela do Windows (.scr). Abre o rancho em modo descanso numa janela
// WebView2 sem borda, na tela toda, e fecha ao mexer o mouse ou apertar uma tecla.
package main

import (
	"os"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

const endereco = "https://piedrooh.github.io/trainer-timeline/rancho.html?descanso#centro"

var (
	user32            = syscall.NewLazyDLL("user32.dll")
	pSetWindowLongPtr = user32.NewProc("SetWindowLongPtrW")
	pSetWindowPos     = user32.NewProc("SetWindowPos")
	pGetSystemMetrics = user32.NewProc("GetSystemMetrics")
	pSetDPIAware      = user32.NewProc("SetProcessDPIAware")
	pMessageBox       = user32.NewProc("MessageBoxW")
	pShowCursor       = user32.NewProc("ShowCursor")
)

func aviso(t string) {
	a, _ := syscall.UTF16PtrFromString(t)
	b, _ := syscall.UTF16PtrFromString("PokeRanch")
	pMessageBox.Call(0, uintptr(unsafe.Pointer(a)), uintptr(unsafe.Pointer(b)), 0x40)
}

func main() {
	modo := "/s"
	if len(os.Args) > 1 {
		modo = strings.ToLower(os.Args[1])
	}
	switch {
	case strings.HasPrefix(modo, "/p"):
		return // miniatura da janela de configurações: não desenha nada
	case strings.HasPrefix(modo, "/c"):
		aviso("O PokeRanch não tem configurações.\nEle troca de área sozinho e fecha quando você mexe o mouse ou aperta uma tecla.\nPrecisa de internet na primeira vez; depois funciona com o que ficou guardado.")
		return
	}
	pSetDPIAware.Call()
	dados := filepath.Join(os.Getenv("LOCALAPPDATA"), "PokeRanchScreensaver")
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		DataPath:      dados,
		AutoFocus:     true,
		WindowOptions: webview2.WindowOptions{Title: "PokeRanch", Width: 1280, Height: 720},
	})
	if w == nil {
		aviso("Não consegui abrir o PokeRanch: falta o Microsoft Edge WebView2 neste PC.")
		return
	}
	defer w.Destroy()
	hwnd := uintptr(w.Window())
	cx, _, _ := pGetSystemMetrics.Call(0)
	cy, _, _ := pGetSystemMetrics.Call(1)
	const wsPopup, wsVisible = 0x80000000, 0x10000000
	gwlStyle := -16
	pSetWindowLongPtr.Call(hwnd, uintptr(gwlStyle), wsPopup|wsVisible)
	hwndTopmost := -1
	pSetWindowPos.Call(hwnd, uintptr(hwndTopmost), 0, 0, cx, cy, 0x0020|0x0040) // FRAMECHANGED | SHOWWINDOW
	pShowCursor.Call(0)
	w.Bind("sairDescanso", func() { w.Dispatch(func() { w.Terminate() }) })
	w.Init(`(function(){var p=null,t0=Date.now(),sai=function(){if(Date.now()-t0>1500)window.sairDescanso();};
addEventListener('mousemove',function(e){if(!p){p=[e.screenX,e.screenY];return;}if(Math.abs(e.screenX-p[0])+Math.abs(e.screenY-p[1])>10)sai();},true);
['keydown','mousedown','wheel','touchstart'].forEach(function(n){addEventListener(n,sai,true);});})();`)
	w.Navigate(endereco)
	w.Run()
}
