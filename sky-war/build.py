#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""HEROES: SKY WAR — 단일 index.html 빌더.

src/template.html 의 자리표시자에 CSS · Three.js r160(vendor/three.min.js) · 스토리 영상/포스터(data URI) ·
게임 소스(ORDER)를 모두 인라인해 오프라인에서도 한 파일로 도는 index.html 을 만든다.
  · media/story_*.mp4 · media/story_*.jpg → window.SW_MEDIA (data URI)
  · audio/bgm_*.mp3 → 파일로 동봉 (미니앱은 같은 폴더의 audio/ 를 함께 포함, GitHub Pages 는 상대 경로)
사용:  python3 build.py
"""
import base64
import hashlib
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
MEDIA = os.path.join(ROOT, 'media')
OUT = os.path.join(ROOT, 'index.html')
THREE = os.path.join(ROOT, 'vendor', 'three.min.js')
MINI3D = os.path.join(ROOT, '..', 'assets', 'mini3d-runtime.js')  # Phase 2 공통 Mini3D Runtime (JuGu/assets 정본)

# 로드 순서: 상수/유틸 → 데이터 → 아트 → 오디오 → 멀티플레이 어댑터 → 3D → 2D → 게임 → UI
ORDER = ['reality-high.js', 'core.js', 'data.js', 'art.js', 'audio.js', 'net.js', 'gfx3d.js', 'gfx2d.js', 'game.js', 'ui.js']


def read(path):
    with open(path, 'r', encoding='utf-8') as f:
        return f.read()


def media_js():
    """media/ 폴더의 스토리 MP4·포스터 JPG 를 data URI 로 묶어 JS 리터럴을 만든다.
    [v7.15 · P1 로딩 분할] 이 리터럴은 index.html 에 인라인하지 않고 별도 파일 story_media.js 로 저장한다 —
    타이틀 진입에 필요 없는 스토리 영상(약 3.9MB base64)을 첫 시청/목록 열기 때 지연 로딩한다."""
    entries = []
    total = 0
    if os.path.isdir(MEDIA):
        for name in sorted(os.listdir(MEDIA)):
            low = name.lower()
            if low.endswith('.mp4'):
                mime, key = 'video/mp4', os.path.splitext(name)[0]
            elif low.endswith('.jpg'):
                mime, key = 'image/jpeg', '_' + name
            elif low.endswith('.webp'):
                mime = 'image/webp'
                base = os.path.splitext(name)[0]
                if base.startswith('skywar-'):
                    base = 'story_' + base[len('skywar-'):].replace('-', '_')
                key = '_' + base + '.webp'
            else:
                continue
            path = os.path.join(MEDIA, name)
            raw = open(path, 'rb').read()
            total += len(raw)
            b64 = base64.b64encode(raw).decode('ascii')
            entries.append('"%s":"data:%s;base64,%s"' % (key, mime, b64))
    js = '/* 스토리 영상 · 포스터 (data URI %d개, 원본 %.2f MB) — story_media.js 지연 로딩 */\nwindow.SW_MEDIA = {%s};\n' % (
        len(entries), total / 1048576.0, ','.join(entries))
    return js, total, len(entries)


def main():
    tpl = read(os.path.join(SRC, 'template.html'))
    css = read(os.path.join(SRC, 'style.css'))
    three = read(THREE)
    mini3d = read(MINI3D)
    for token in ('</script',):
        if token in three:
            raise SystemExit('three.min.js 에 %r 가 있어 인라인 불가' % token)
        if token in mini3d:
            raise SystemExit('mini3d-runtime.js 에 %r 가 있어 인라인 불가' % token)
    mjs, media_bytes, media_n = media_js()
    media_path = os.path.join(ROOT, 'story_media.js')
    with open(media_path, 'w', encoding='utf-8') as f:
        f.write(mjs)
    media_boot = ('/* [v7.15 · P1 로딩 분할] 스토리 영상·포스터 %d개(원본 %.2f MB)는 story_media.js 로 지연 로딩 */\n'
                  'window.__SW_MEDIA_SRC = \'./story_media.js\';\n'
                  'window.SW_MEDIA = window.SW_MEDIA || null;\n') % (media_n, media_bytes / 1048576.0)
    story_dir = os.path.join(ROOT, 'story')
    story_js = ''
    for sname in ('story-engine.js', 'story-data.js'):
        story_js += '/* ==================== story/%s ==================== */\n%s\n' % (sname, read(os.path.join(story_dir, sname)))
    if '</script' in story_js:
        raise SystemExit('story 소스에 </script 가 있어 인라인 불가')
    parts = []
    for name in ORDER:
        parts.append('/* ==================== %s ==================== */\n%s' % (name, read(os.path.join(SRC, name))))
    js = '\n'.join(parts)
    if '</script' in js:
        raise SystemExit('소스에 </script 가 있어 인라인 불가')

    html = (tpl.replace('/*__CSS__*/', css).replace('/*__THREE__*/', three)
               .replace('/*__MEDIA__*/', media_boot).replace('/*__MINI3D__*/', mini3d).replace('/*__SRC__*/', js).replace('/*__STORY__*/', story_js))
    # 빌드 검산: 자리표시자가 모두 치환됐는지
    for leftover in ('/*__CSS__*/', '/*__THREE__*/', '/*__MEDIA__*/', '/*__MINI3D__*/', '/*__SRC__*/', '/*__STORY__*/'):
        if leftover in html:
            raise SystemExit('치환되지 않은 자리표시자: ' + leftover)

    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(html)
    h = hashlib.sha256(html.encode('utf-8')).hexdigest()[:12]
    print('built %s  %.2f MB  sha256:%s' % (os.path.relpath(OUT, ROOT), len(html.encode('utf-8')) / 1048576.0, h))
    print('  css %.1f KB · three %.1f KB · mini3d %.1f KB · media(offload→story_media.js) %.2f MB · game js %.1f KB' % (
        len(css) / 1024.0, len(three) / 1024.0, len(mini3d) / 1024.0, media_bytes / 1048576.0, len(js) / 1024.0))
    print('  wrote story_media.js  %.2f MB' % (os.path.getsize(media_path) / 1048576.0))
    print('  story inline engine+data %.1f KB' % (len(story_js) / 1024.0))
    return 0


if __name__ == '__main__':
    sys.exit(main())
