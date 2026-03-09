# ParamURL — Chrome Extension

**ParamURL** is a lightweight Chrome Extension that gives you a quick-access menu of frequently used URL templates with dynamic parameters. Stop manually editing URLs for Jira tickets, GitHub searches, internal dashboards, and more — just pick a template, fill in the blanks, and go.

---

## Features

### Core
- **Saved URL Templates** — Keep a personal library of URL patterns you use daily.
- **Dynamic Parameters** — Define placeholders like `{ticket_id}` or `{query}` that become input fields at runtime.
- **Default Parameter Values** — Use `{region=us-east-1}` syntax to pre-fill inputs with sensible defaults.
- **Instant Navigation** — One click to construct the URL and open it in a new tab.
- **Copy URL** — Copy the constructed URL to your clipboard without opening a tab.
- **Live URL Preview** — See the final URL update in real-time as you type parameter values.

### Organization
- **Search & Filter** — Instantly filter templates by name, URL, or category.
- **Categories** — Organize templates into collapsible groups (e.g., Work, Personal, DevOps).
- **Pin / Favorites** — Pin frequently used templates to the top of the list.
- **Drag & Drop Reordering** — Manually sort templates by dragging them into position.
- **Duplicate** — Clone any template with one click and tweak it.

### Integration
- **Keyboard Shortcut** — Open the popup with `Ctrl+Shift+U` (Mac: `Cmd+Shift+U`).
- **Omnibox** — Type `pu` in the Chrome address bar, then a template name and parameters.
- **Context Menu** — Select text on any page, right-click, and send it to a template via the ParamURL menu.
- **Recent Fills** — Parameter inputs remember the last values you used for each template.

### UI & Settings
- **Dark Mode** — Automatic (follows system), light, or dark theme toggle.
- **Import / Export** — Back up your templates to JSON or share them with teammates.
- **Toast Notifications** — Non-intrusive feedback for actions like save, delete, copy, and import.
- **Synced Storage** — Templates follow your Chrome profile across devices via `chrome.storage.sync`.

---

## Installation

### Option A: Chrome Web Store (recommended for regular use)

Publishing to the Chrome Web Store is the only way to install without Developer Mode.

1. **Register** at the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) (one-time $5 fee).

2. **Build the ZIP** using the included build script:

   ```bash
   python build.py
   ```

   This creates `dist/paramurl-v2.0.0.zip` containing only the required extension files.

3. Upload the ZIP in the Developer Dashboard. See [`WEBSTORE_LISTING.md`](WEBSTORE_LISTING.md) for every field you need to fill in (description, privacy, permissions, screenshots, etc.).

4. Choose **Public** (searchable) or **Unlisted** (direct link only) visibility.

5. Once approved (typically 1–3 business days), share the Web Store link.

### Option B: Load Unpacked (Developer Mode)

1. **Clone** this repository to your local machine.

2. Navigate to `chrome://extensions` in Chrome.

3. Enable **Developer mode** (top-right toggle).

4. Click **Load unpacked** and select this project folder.

5. Pin ParamURL to the toolbar via the puzzle-piece icon.

### Option C: Enterprise / Group Policy

IT admins can force-install via Google Workspace Admin Console or the `ExtensionInstallForcelist` policy.

---

## Usage Guide

### Adding a Template

1. Open the popup and click the **+** button.
2. Fill in:
   - **Display Name** — A label like "Jira Ticket".
   - **URL Template** — The URL with `{placeholder}` tokens.
   - **Category** — (Optional) A group name like "Work" or "DevOps".
3. Click **Save**.

### Parameter Syntax

| Syntax | Meaning |
|---|---|
| `{ticket_id}` | Required parameter named "ticket_id" |
| `{region=us-east-1}` | Parameter with a default value |
| `{org}/{repo}` | Multiple parameters in one URL |

**Rules:**
- Names must start with a letter or underscore.
- Names can contain letters, digits, and underscores.
- Duplicate names in the same URL share a single input field.

### Example Templates

| Display Name | URL Template | Category |
|---|---|---|
| Jira Ticket | `https://company.atlassian.net/browse/{ticket_id}` | Work |
| GitHub Repo | `https://github.com/{org}/{repo}` | Dev |
| AWS S3 | `https://{region=us-east-1}.console.aws.amazon.com/s3/buckets/{bucket}` | DevOps |
| Google Search | `https://www.google.com/search?q={query}` | |

### Using a Template

1. Click a template in the list.
2. Fill in the parameter fields (pre-filled with defaults or recent values).
3. See the live URL preview update as you type.
4. Click **Generate & Open** to open the URL, or **Copy URL** to copy it.

### Omnibox

Type `pu` in the Chrome address bar, press Tab, then type a template name followed by parameter values separated by spaces.

```
pu Jira Ticket PROJ-456
```

### Context Menu

1. Select text on any webpage (e.g., a ticket ID).
2. Right-click → **ParamURL** → select a template.
3. The selected text fills the first parameter and the URL opens.

### Managing Templates

| Action | How |
|---|---|
| **Pin** | Hover a template → click the pin icon |
| **Duplicate** | Hover → click the copy icon |
| **Edit** | Hover → click the pencil icon |
| **Delete** | Hover → click the trash icon → confirm |
| **Reorder** | Drag the grip handle on the left of any template |
| **Search** | Type in the search bar at the top of the list |

### Settings

Click the gear icon in the header to access:
- **Theme** — Auto / Light / Dark
- **Export** — Download all templates as a JSON file
- **Import** — Upload a JSON file to replace or merge templates

---

## Project Structure

```
paramurl/
├── manifest.json      Manifest V3 config — permissions, commands, omnibox
│                      keyword, background service worker, popup entry point.
│
├── background.js      Service worker — handles context menu creation and
│                      clicks, omnibox suggestions and navigation, and
│                      usage tracking.
│
├── popup.html         Popup shell — four view containers (list, input,
│                      form, settings), search bar, toast element.
│
├── popup.css          All styling — CSS custom properties, light/dark
│                      themes, transitions, drag-drop indicators, toast,
│                      category groups, settings panel.
│
├── popup.js           Popup logic — storage, search, rendering, drag-drop,
│                      pin/duplicate/CRUD, live preview, import/export,
│                      theme management, recent fills, and toast system.
│
├── build.py           Build script — packages the extension into .zip
│                      (for Web Store) and optionally .crx (signed or
│                      unsigned). Zero external dependencies.
│
├── icons/
│   ├── icon16.png     Toolbar icon (16×16)
│   ├── icon48.png     Extensions page icon (48×48)
│   └── icon128.png    Chrome Web Store icon (128×128)
│
├── WEBSTORE_LISTING.md  Copy-paste reference for every Chrome Web Store
│                      dashboard field: description, privacy, permissions,
│                      screenshots, distribution, and pre-submit checklist.
│
├── .gitignore         Ignores dist/, *.pem, *.crx from version control.
│
└── README.md          This file.
```

---

## Building for Distribution

A `build.py` script is included to package the extension. It requires **Python 3.8+** and has no external dependencies.

### Build a .zip (for Chrome Web Store upload)

```bash
python build.py
```

Output: `dist/paramurl-v2.0.0.zip`

### Build a .zip + unsigned .crx

```bash
python build.py --crx
```

### Build a .zip + signed .crx (with a PEM key)

```bash
# Generate a new key and build in one step:
python build.py --gen-key --key key.pem

# Or use an existing key:
python build.py --crx --key key.pem
```

Signing requires **OpenSSL** on your PATH (ships with macOS and Linux; on Windows, install via Git for Windows or separately). The signed `.crx` output also prints the stable **Extension ID** derived from your key.

### Custom output directory

```bash
python build.py --output-dir build/
```

### Clean build artifacts

```bash
python build.py --clean
```

> **Keep your `key.pem` safe.** It determines your extension's ID. If you lose it, you cannot update a previously published .crx. The `.gitignore` excludes `*.pem`, `*.crx`, and `dist/` by default.

---

## Data Model

Templates are stored in `chrome.storage.sync` under `paramurl_templates`:

```json
[
  {
    "id": "a1b2c3d4-...",
    "displayName": "Jira Ticket",
    "urlTemplate": "https://company.atlassian.net/browse/{ticket_id}",
    "category": "Work",
    "pinned": true,
    "useCount": 12,
    "lastUsed": 1708300000000
  }
]
```

Additional storage keys:

| Key | Purpose |
|---|---|
| `paramurl_templates` | Array of template objects |
| `paramurl_recent_fills` | Last-used parameter values per template ID |
| `paramurl_settings` | User preferences (theme) |

---

## Permissions

| Permission | Reason |
|---|---|
| `storage` | Persist templates, recent fills, and settings. |
| `contextMenus` | Add "ParamURL" to the right-click context menu. |

---

## License

MIT — use it however you like.
