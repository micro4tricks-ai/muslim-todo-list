#!/bin/bash
# Takes out of a built AppImage what stops it on newer systems than the one it was built on, and packs
# it again in place, behind the same start code:
# - Wayland's client libraries: they must be the system's own, as its graphics drivers are made for them
#   (else «Could not create default EGL display: EGL_BAD_PARAMETER» on Fedora, Arch and others); ours are
#   kept aside for a system that has none;
# - GStreamer's video-call plugins: they bring libsoup 2 into a page that uses libsoup 3, which ends it
#   when a sound plays. The app makes no calls.
# usage: appimage-clean.sh FILE.AppImage (needs squashfs-tools and binutils)
set -euo pipefail
img=$(realpath "$1"); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
chmod +x "$img"; cd "$tmp"
at=$("$img" --appimage-offset)
"$img" --appimage-extract > /dev/null
lib=squashfs-root/usr/lib
for w in client cursor egl server; do
  mkdir -p "$lib/spare/wayland-$w"; mv -v "$lib"/libwayland-"$w".so* "$lib/spare/wayland-$w/"
done
cat >> squashfs-root/apprun-hooks/linuxdeploy-plugin-gtk.sh <<'SH'
# The AppImage's own copy of a Wayland library, only where the system has none (desktop/appimage-clean.sh).
for w in client cursor egl server; do
  if ! { /sbin/ldconfig -p || ldconfig -p; } 2>/dev/null | grep -q "libwayland-$w\\.so"; then
    export LD_LIBRARY_PATH="${LD_LIBRARY_PATH:+$LD_LIBRARY_PATH:}$this_dir/usr/lib/spare/wayland-$w"
  fi
done
SH
rm -fv "$lib"/libsoup-2.4.so* "$lib"/libgupnp*.so* "$lib"/libgssdp*.so* "$lib"/libnice.so*
for f in "$lib"/gstreamer-1.0/*.so; do
  if readelf -d "$f" | grep -qE 'NEEDED.*lib(nice|gupnp|gssdp|gstwebrtc)'; then rm -v "$f"; fi
done
# Nothing left may still ask for what was taken out (Wayland aside: the system has it).
left=$(find "$lib" -name '*.so*' -type f -exec sh -c 'readelf -d "$1" 2>/dev/null | grep -qE "NEEDED.*lib(soup-2|nice|gupnp|gssdp)" && echo "$1"' _ {} \;)
if [ -n "$left" ]; then echo "still needed by: $left"; exit 1; fi
comp=$(unsquashfs -s -o "$at" "$img" | awk '/^Compression/ {print $2}')
mksquashfs squashfs-root fs -root-owned -noappend -quiet -no-progress -comp "$comp" -b 1M
{ head -c "$at" "$img"; cat fs; } > new
chmod +x new; mv new "$img"
ls -la "$img"
