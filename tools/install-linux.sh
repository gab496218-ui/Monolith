#!/bin/sh
# Installs MONOLITH for this user only. No password or root needed. Run it again to update.
#   ./install.sh            install
#   ./install.sh --remove   uninstall (your MONOLITH settings and accounts stay)
set -eu
here="$(cd "$(dirname "$0")" && pwd)"
data="${XDG_DATA_HOME:-$HOME/.local/share}"
app="$data/monolith-app"
desktop="$data/applications/monolith.desktop"
link="$HOME/.local/bin/monolith"

if [ "${1:-}" = "--remove" ]; then
  rm -rf "$app"; rm -f "$desktop"
  if [ -L "$link" ]; then rm -f "$link"; fi
  echo "MONOLITH was removed."; exit 0
fi
[ "$here" != "$app" ] || { echo "Run install.sh from the folder you unpacked, not from the installed copy."; exit 1; }
[ -x "$here/monolith" ] || { echo "The monolith program is missing next to install.sh."; exit 1; }
if [ -e "$link" ] && [ ! -L "$link" ]; then echo "$link already exists and isn't MONOLITH."; exit 1; fi

mkdir -p "$data/applications" "$HOME/.local/bin"
rm -rf "$app.new"; cp -R "$here" "$app.new"
rm -rf "$app"; mv "$app.new" "$app"
ln -sfn "$app/monolith" "$link"
cat > "$desktop" <<END
[Desktop Entry]
Type=Application
Name=MONOLITH
Comment=Run several Claude Code and Codex agents side by side
Exec="$app/monolith"
Icon=$app/resources/icon.png
Terminal=false
Categories=Development;
StartupWMClass=monolith
END
echo "Done. Open MONOLITH from your app menu, or run: $link"
