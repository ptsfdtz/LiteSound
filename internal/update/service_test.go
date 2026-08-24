package update

import "testing"

func TestIsNewerVersion(t *testing.T) {
	tests := []struct {
		name    string
		current string
		latest  string
		want    bool
	}{
		{name: "patch update", current: "v0.2.1", latest: "v0.2.2", want: true},
		{name: "minor update", current: "0.2.9", latest: "v0.3.0", want: true},
		{name: "same version", current: "v1.0.0", latest: "1.0.0", want: false},
		{name: "older release", current: "v2.0.0", latest: "v1.9.9", want: false},
		{name: "development build", current: "dev", latest: "v9.0.0", want: false},
		{name: "stable after prerelease", current: "v1.0.0-rc.1", latest: "v1.0.0", want: true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := isNewerVersion(tt.current, tt.latest); got != tt.want {
				t.Fatalf("isNewerVersion(%q, %q) = %v, want %v", tt.current, tt.latest, got, tt.want)
			}
		})
	}
}

func TestPickInstallerAsset(t *testing.T) {
	assets := []githubAssetBrief{
		{Name: "LiteSound-macos-arm64-v1.0.0.dmg", BrowserDownloadURL: "https://example.com/mac"},
		{Name: "LiteSound-windows-amd64-v1.0.0-installer.exe", BrowserDownloadURL: "https://example.com/win"},
	}

	asset, ok := pickInstallerAsset(assets, "windows", "amd64")
	if !ok {
		t.Fatal("expected a compatible Windows installer")
	}
	if asset.BrowserDownloadURL != "https://example.com/win" {
		t.Fatalf("selected %q, want Windows installer", asset.Name)
	}
}

func TestParseSHA256Digest(t *testing.T) {
	digest := "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
	if got := parseSHA256Digest("sha256:" + digest); got != digest {
		t.Fatalf("parseSHA256Digest() = %q, want %q", got, digest)
	}
	if got := parseSHA256Digest("not-a-digest"); got != "" {
		t.Fatalf("invalid digest parsed as %q", got)
	}
}
