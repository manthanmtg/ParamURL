# Chrome Web Store — Listing Details for ParamURL

Everything you need to fill in when publishing. Copy-paste directly into the
Chrome Web Store Developer Dashboard. Fields marked **(required)** will block
submission if left empty.

---

## 1. Store Listing Tab

### Product Details

**Item Language** (required)
```
English (United States)
```

**Primary Category** (required)
```
Productivity
```

**Detailed Description** (required)
> This is the long description shown on your store listing page.
> Maximum ~16,000 characters. No keyword stuffing.

```
ParamURL gives you a quick-access popup of saved URL templates with dynamic parameters. Select a template, fill in the blanks, and instantly open the constructed URL in a new tab.

Perfect for developers, QA engineers, support teams, and anyone who repeatedly navigates to URLs that differ only by a ticket ID, username, query term, region, or other variable.

HOW IT WORKS
1. Save a URL template like https://company.atlassian.net/browse/{ticket_id}
2. Click the template in the popup
3. Type the value (e.g., PROJ-456) and hit Enter
4. The full URL opens in a new tab

KEY FEATURES
• Dynamic parameters — Use {param} placeholders that become input fields. Supports default values with {param=default} syntax.
• Search & filter — Instantly find templates by name, URL, or category.
• Categories — Organize templates into collapsible groups (Work, Personal, DevOps, etc.).
• Pin favorites — Pin your most-used templates to the top of the list.
• Drag & drop reorder — Arrange templates in any order you like.
• Duplicate — Clone any template with one click and tweak it.
• Live URL preview — See the final URL update in real-time as you type.
• Copy URL — Copy the constructed URL to your clipboard without opening a tab.
• Recent fills — Inputs remember your last-used values for each template.
• Keyboard shortcut — Open the popup instantly with Ctrl+Shift+U (Mac: Cmd+Shift+U).
• Omnibox — Type "pu" in the address bar, then a template name and parameter values.
• Context menu — Select text on any page, right-click, and send it directly to a template.
• Dark mode — Follows your system theme, or set it manually to Light / Dark.
• Import / Export — Back up templates to JSON or share them with your team.
• Synced storage — Templates follow your Chrome profile across all your devices.

EXAMPLE TEMPLATES
• Jira Ticket → https://company.atlassian.net/browse/{ticket_id}
• GitHub Repo → https://github.com/{org}/{repo}
• AWS S3 → https://{region=us-east-1}.console.aws.amazon.com/s3/buckets/{bucket}
• Google Search → https://www.google.com/search?q={query}

ParamURL is open source, lightweight, and requires only the "storage" and "contextMenus" permissions — no data ever leaves your browser.
```

### Graphic Assets

**Store Icon** (required) — 128x128 px PNG
```
File: icons/icon128.png (already included in the project)
```

**Screenshots** (required) — at least 1, up to 5. Size: 1280x800 px or 640x400 px PNG/JPEG.

> You must create these yourself. Suggested screenshots:

```
1. screenshot-list-view.png        — Popup showing a list of saved templates
2. screenshot-input-view.png       — Filling in parameters with live URL preview
3. screenshot-dark-mode.png        — The popup in dark mode
4. screenshot-categories.png       — Templates organized into category groups
5. screenshot-settings.png         — Settings view with theme toggle and import/export
```

> Tip: Open the popup, resize your browser to ~1280x800, and use macOS Screenshot
> (Cmd+Shift+4) or Chrome DevTools device mode to capture at the correct dimensions.

**Small Promo Tile** (required) — 440x280 px PNG/JPEG
```
Suggested design:
  - Indigo (#6366F1) gradient background
  - White "ParamURL" text + link icon
  - Tagline: "URL templates with dynamic parameters"
```

**Marquee Promo Tile** (optional) — 1400x560 px PNG/JPEG
```
Same style as small tile, larger canvas. Only needed if featured by Chrome Web Store editors.
```

**Promotional Video** (optional) — YouTube URL
```
A short (30-60s) screen recording demonstrating:
  1. Adding a template
  2. Filling parameters and opening a URL
  3. Using the omnibox shortcut
```

### Additional Fields

**Homepage URL** (optional)
```
https://github.com/YOUR_USERNAME/paramurl
```

**Support URL** (optional)
```
https://github.com/YOUR_USERNAME/paramurl/issues
```

**Content Rating — Mature Content** (required)
```
☐ No mature content  (select this)
```

---

## 2. Privacy Tab

### Single Purpose Description (required)

> A short statement explaining your extension's single, narrow purpose.

```
ParamURL provides a quick-access popup for navigating to frequently used URLs that require dynamic parameters (e.g., Jira tickets, GitHub repos, AWS console pages). Users save URL templates with {placeholder} tokens, fill in the values, and open the constructed URL.
```

### Permission Justifications (required)

> One justification per permission declared in your manifest.

| Permission | Justification |
|---|---|
| `storage` | Used to persist the user's saved URL templates, recent parameter values, and theme preferences across browser sessions using chrome.storage.sync. No data is sent externally. |
| `contextMenus` | Used to add a "ParamURL" entry to the right-click context menu so users can select text on a page and send it to a template as a parameter value. |

### Remote Code (required)

```
☐ No, I am not using remote code.
```

> ParamURL does not load, fetch, or execute any remote/external JavaScript. All code
> is bundled locally in the extension package.

### Data Usage Disclosure (required)

> Checkboxes under "What data does your extension collect?"

```
☐ Personally identifiable information    — NOT collected
☐ Health information                     — NOT collected
☐ Financial and payment information      — NOT collected
☐ Authentication information             — NOT collected
☐ Personal communications                — NOT collected
☐ Location                               — NOT collected
☐ Web history                            — NOT collected
☐ User activity                          — NOT collected
☐ Website content                        — NOT collected
```

> Select: **"I do not collect any data from users."**

### Data Usage Certifications (required)

> Check all that apply:

```
☑ I certify that my extension's data collection, use, and disclosure practices
  comply with the Chrome Web Store Developer Program Policies, including the
  limited use requirements.

☑ I certify that my extension does not sell user data.

☑ I certify that my extension does not use or transfer user data for purposes
  that are unrelated to the item's single purpose.

☑ I certify that my extension does not use or transfer user data to determine
  creditworthiness or for lending purposes.
```

### Privacy Policy URL (required if collecting data; otherwise strongly recommended)

```
https://github.com/YOUR_USERNAME/paramurl/blob/main/PRIVACY.md
```

> Suggested minimal privacy policy (create a PRIVACY.md in your repo):

```markdown
# Privacy Policy — ParamURL

ParamURL does not collect, transmit, or share any personal data.

All data (URL templates, parameter values, preferences) is stored locally
in your browser using chrome.storage.sync and is only synced across your
own Chrome profile by Google's built-in sync mechanism.

No analytics, tracking, or third-party services are used.

Contact: your-email@example.com
```

---

## 3. Distribution Tab

### Pricing (required)

```
◉ Free
☐ Contains in-app purchases
```

### Visibility (required)

```
Choose one:

◉ Public     — Listed and searchable on the Chrome Web Store (most common)
○ Unlisted   — Not searchable; only accessible via direct URL (good for teams)
○ Private    — Only visible to specified trusted testers
```

### Geographic Distribution (required)

```
◉ All regions
```

> Or deselect "All regions" and pick specific countries if this is region-specific.

---

## 4. Pre-Submission Checklist

Before clicking "Submit for Review", verify:

```
☑ manifest.json "description" is ≤ 132 characters
☑ manifest.json "version" is set correctly
☑ All 3 icon sizes present (16, 48, 128)
☑ ZIP uploaded and processed without errors
☑ At least 1 screenshot uploaded (1280x800 or 640x400)
☑ Small promo tile uploaded (440x280)
☑ Store icon uploaded (128x128)
☑ Detailed description filled in
☑ Single purpose statement filled in
☑ All permission justifications provided
☑ Remote code declared as "No"
☑ Data usage disclosure completed
☑ Data usage certifications checked
☑ Privacy policy URL provided
☑ Visibility set (Public / Unlisted / Private)
☑ Geographic distribution set
☑ Content rating set (No mature content)
```

---

## 5. After Submission

- **Review time**: Typically 1–3 business days. Complex extensions may take longer.
- **Rejection**: You'll receive an email with the reason. Fix the issue, bump the version in `manifest.json`, rebuild with `python build.py`, and resubmit.
- **Updates**: Upload a new ZIP with an incremented version number. Same review process.
- **Extension ID**: Assigned on first upload. It stays the same for all future updates. If you used a signed `.crx` key, the ID matches the one printed by `build.py`.
