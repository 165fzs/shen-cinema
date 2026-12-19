#!/usr/bin/env python3
"""双人影院 7 天维护脚本：检查 1080P/4K 线路与 GitHub 上的 AI 画质增强项目动态。"""
import json, re, ssl, time, urllib.request, urllib.parse

UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125 Safari/537.36'
CURATED = [
    ('你的名字。', 'https://vod.guoluche.com/20240706/9yqw8scg/index.m3u8'),
    ('天气之子', 'https://vod.guoluche.com/20230717/9hdHQ16g/index.m3u8'),
    ('楚门的世界', 'https://vod.guoluche.com/jqp/LaEO5BXk/index.m3u8'),
]
AI_REPOS = ['monyone/Anime4K.js', 'sb2702/websr']
ctx = ssl._create_unverified_context()

def get_json(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/vnd.github+json'})
    with urllib.request.urlopen(req, timeout=20, context=ctx) as r:
        return json.loads(r.read().decode('utf-8', 'ignore'))

def probe(url):
    for cand in [url, 'https://pz.v88.qzz.io/?url=' + urllib.parse.quote(url, safe='')]:
        try:
            req = urllib.request.Request(cand, headers={'User-Agent': UA, 'Accept': '*/*'})
            with urllib.request.urlopen(req, timeout=8, context=ctx) as r:
                text = r.read(60000).decode('utf-8', 'ignore')
            if text.lstrip().upper().startswith('#EXTM3U'):
                res = re.findall(r'RESOLUTION=(\d+)x(\d+)', text, re.I)
                widths = [int(w) for w, h in res]
                heights = [int(h) for w, h in res]
                mw = max(widths) if widths else 0
                mh = max(heights) if heights else 0
                if mw >= 3840 or mh >= 2160:
                    label = '4K'
                elif mw >= 1920 or mh >= 1080:
                    label = '1080P'
                else:
                    label = str(mh) + 'P' if mh else '未标清'
                return {'ok': label in ('4K', '1080P'), 'label': label, 'width': mw, 'height': mh}
        except Exception as e:
            last = str(e)[:80]
    return {'ok': False, 'label': '检测失败', 'width': 0, 'height': 0}

report = {'last_run': time.strftime('%Y-%m-%d %H:%M:%S UTC', time.gmtime()), 'cycle_days': 7, 'curated': [], 'ai_projects': [], 'notes': []}
for title, url in CURATED:
    q = probe(url)
    q['title'] = title
    report['curated'].append(q)
for repo in AI_REPOS:
    try:
        info = get_json('https://api.github.com/repos/' + repo)
        commits = get_json('https://api.github.com/repos/' + repo + '/commits?per_page=1')
        latest = commits[0] if isinstance(commits, list) and commits else {}
        report['ai_projects'].append({
            'repo': repo,
            'stars': info.get('stargazers_count'),
            'license': (info.get('license') or {}).get('spdx_id'),
            'updated_at': info.get('updated_at'),
            'default_branch': info.get('default_branch'),
            'latest_commit': (latest.get('sha') or '')[:12],
            'latest_commit_date': ((latest.get('commit') or {}).get('committer') or {}).get('date'),
            'url': info.get('html_url'),
            'integrated': repo == 'monyone/Anime4K.js'
        })
    except Exception as e:
        report['ai_projects'].append({'repo': repo, 'error': str(e)[:120]})
bad = [x for x in report['curated'] if not x.get('ok')]
if bad:
    report['notes'].append('以下精选线路本次未检测到 1080P/4K：' + '、'.join(x['title'] for x in bad))
else:
    report['notes'].append('精选 3 部线路全部检测到 1080P/4K。')
report['notes'].append('已集成 monyone/Anime4K.js（MIT，WebGL 实时画质增强）；sb2702/websr（WebGPU AI 超分）持续观察，暂未默认接入。')
with open('maintenance_status.json', 'w', encoding='utf-8') as f:
    json.dump(report, f, ensure_ascii=False, indent=2)
print(json.dumps(report, ensure_ascii=False, indent=2))
