package main

import (
	"bytes"
	_ "embed"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
)

//go:embed release/mobile/index.html
var page []byte

func main() {
	dir := filepath.Join(os.Getenv("LOCALAPPDATA"), "SOL", "Application")
	if err := os.MkdirAll(dir, 0700); err != nil {
		panic(err)
	}
	path := filepath.Join(dir, "index.html")
	old, _ := os.ReadFile(path)
	if !bytes.Equal(old, page) {
		if err := os.WriteFile(path, page, 0600); err != nil {
			panic(err)
		}
	}
	address := (&url.URL{Scheme: "file", Path: "/" + filepath.ToSlash(path)}).String()
	for _, root := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		edge := filepath.Join(os.Getenv(root), "Microsoft", "Edge", "Application", "msedge.exe")
		if err := exec.Command(edge, "--app="+address).Start(); err == nil {
			return
		}
	}
	if err := exec.Command("rundll32", "url.dll,FileProtocolHandler", address).Start(); err != nil {
		panic(err)
	}
}
