package main

import (
	"bytes"
	"embed"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"syscall"
	"unsafe"
)

//go:embed dist
var gameFiles embed.FS

// Keep a stable file URL so the browser can reopen the player's saved game.
func unpack(root string) error {
	content, err := fs.Sub(gameFiles, "dist")
	if err != nil {
		return err
	}
	return fs.WalkDir(content, ".", func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		path := filepath.Join(root, filepath.FromSlash(name))
		if entry.IsDir() {
			return os.MkdirAll(path, 0755)
		}
		data, err := fs.ReadFile(content, name)
		if err != nil {
			return err
		}
		if old, err := os.ReadFile(path); err == nil && bytes.Equal(old, data) {
			return nil
		}
		tmp, err := os.CreateTemp(filepath.Dir(path), ".update-*")
		if err != nil {
			return err
		}
		defer os.Remove(tmp.Name())
		_, err = tmp.Write(data)
		closeErr := tmp.Close()
		if err != nil {
			return err
		}
		if closeErr != nil {
			return closeErr
		}
		return os.Rename(tmp.Name(), path)
	})
}

func wide(s string) *uint16 {
	p, _ := syscall.UTF16PtrFromString(s)
	return p
}

func launch() error {
	dir, err := os.UserCacheDir()
	if err != nil {
		return err
	}
	root := filepath.Join(dir, "InsectChronicle", "game")
	if err := unpack(root); err != nil {
		return err
	}
	open := syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteW")
	code, _, _ := open.Call(0, uintptr(unsafe.Pointer(wide("open"))),
		uintptr(unsafe.Pointer(wide(filepath.Join(root, "index.html")))), 0, 0, 1)
	if code <= 32 {
		return fmt.Errorf("无法打开默认浏览器（Windows 错误 %d）。可以用 Edge 或 Chrome 打开 %s", code, filepath.Join(root, "index.html"))
	}
	return nil
}

func main() {
	if err := launch(); err != nil {
		dialog := syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")
		dialog.Call(0, uintptr(unsafe.Pointer(wide(err.Error()))), uintptr(unsafe.Pointer(wide("虫境远征"))), 0x10)
		os.Exit(1)
	}
}
