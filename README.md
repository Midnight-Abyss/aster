# 🛡️ PhishShield

**A lightweight Chrome extension that scans all links on the current page and alerts users about suspicious or potentially phishing links in real time.**

## 🔍 Features

- **Real-time Link Scanning**: Automatically scans all links on the current webpage
- **Phishing Detection**: Identifies suspicious domains and patterns:
  - Detects suspicious TLDs (e.g., `.ru`, `.tk`, etc.)
  - Flags URL shorteners (bit.ly, tinyurl.com, etc.)
  - Pattern-based threat detection
- **Instant Alerts**: Notifies users about dangerous links as they browse
- **User-Friendly**: Simple, non-intrusive browser extension interface
- **Lightweight**: Minimal resource consumption

## 🚀 Installation

### From Chrome Web Store
*(When published)*

### Manual Installation (Developer Mode)

1. Clone the repository:
   ```bash
   git clone https://github.com/M-Inc-lab/phishshield_extention.git
   cd phishshield_extention
   ```

2. Open Chrome and navigate to `chrome://extensions/`

3. Enable **Developer mode** (toggle in the top-right corner)

4. Click **Load unpacked** and select the repository folder

5. The extension should now appear in your Chrome toolbar

## 📝 Usage

1. **Browse Normally**: The extension runs automatically on all websites
2. **Link Detection**: As you visit websites, the extension scans all links
3. **Alerts**: Suspicious links are highlighted or flagged with warnings
4. **Safe Browsing**: Hover over links to see if they're flagged as suspicious

## 🔧 How It Works

### Detection Methods

| Method | Target | Example |
|--------|--------|---------|
| **Suspicious TLDs** | Domains from high-risk countries | `.ru`, `.ir`, `.tk` |
| **URL Shorteners** | Shortened URL services | `bit.ly`, `tinyurl.com`, `ow.ly` |
| **Pattern Matching** | Known phishing patterns | Lookalike domains, suspicious subdomains |
| **Basic Heuristics** | URL structure analysis | Excessive special characters, obfuscation |

### Architecture

```
┌─────────────────────────────────────┐
│   Chrome Extension Manifest         │
└────────────┬────────────────────────┘
             │
    ┌────────┴──────────┐
    │                   │
┌───v────┐      ┌──────v──────┐
│Content │      │ Background  │
│Script  │      │  Service    │
└───┬────┘      └──────┬──────┘
    │                  │
    └──────┬───────────┘
           │
    ┌──────v──────────┐
    │ Link Scanner &  │
    │ Pattern Engine  │
    └─────────────────┘
```

## 📦 Project Structure

```
phishshield_extention/
├── manifest.json          # Extension configuration
├── popup.html            # Extension popup UI
├── popup.css             # Popup styling
├── popup.js              # Popup logic
├── content_script.js     # Page content scanner
├── background.js         # Background service worker
├── icons/                # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

## 🛠️ Development

### Prerequisites
- Chrome browser
- Text editor or IDE

### Building from Source

1. Install dependencies (if any):
   ```bash
   npm install
   ```

2. For development testing, use Chrome DevTools (`Ctrl+Shift+I` in extension popup)

3. Make changes and reload the extension:
   - Go to `chrome://extensions/`
   - Click the refresh icon on the PhishShield card

### Testing

Manual testing recommended:
- Visit known phishing sites (use caution)
- Test with shortened URLs
- Verify alerts appear correctly

## ⚙️ Configuration

### Customizing Detection

Edit `background.js` to modify detection rules:

```javascript
const SUSPICIOUS_TLDS = ['.ru', '.ir', '.tk', '.xyz'];
const SHORTENERS = ['bit.ly', 'tinyurl.com', 'ow.ly'];
const PHISHING_PATTERNS = [/* regex patterns */];
```

## 🔐 Security Considerations

- **No Data Collection**: Links are scanned locally; no data is sent to external servers
- **No Tracking**: User browsing history is never logged or transmitted
- **Open Source**: Code is fully auditable for security
- **Limited Permissions**: Only accesses the necessary browser APIs

## 📊 Compatibility

| Browser | Status | Version |
|---------|--------|---------|
| Chrome | ✅ Supported | 90+ |
| Edge | ✅ Supported | 90+ |
| Chromium | ✅ Supported | Latest |

## 🐛 Known Limitations

- Detection is based on pattern matching and heuristics (not 100% accurate)
- Some legitimate shortened URLs may be flagged
- Requires manual review for critical links
- Performance may vary on pages with thousands of links

## 🤝 Contributing

We welcome contributions! To contribute:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/improvement`)
3. Make your changes
4. Submit a pull request with a clear description

### Improvement Areas
- Machine learning-based detection
- Integration with threat intelligence APIs
- Enhanced UI/UX
- Performance optimization

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 💬 Support

For issues, questions, or suggestions:
1. Check existing [GitHub Issues](https://github.com/M-Inc-lab/phishshield_extention/issues)
2. Create a new issue with detailed description
3. Include steps to reproduce for bugs

## 🙏 Acknowledgments

- Inspired by browser security research and anti-phishing best practices
- Built with Chrome Extension APIs
- Community feedback and contributions

---

**Stay safe online. Stay vigilant. Use PhishShield.** 🛡️
