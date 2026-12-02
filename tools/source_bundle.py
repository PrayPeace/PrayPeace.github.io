#!/usr/bin/env python3
"""비공개 원본(source/ 폴더의 json들)을 드라이브 파일 하나로 묶거나 푼다. 깃허브에 올리지 않는다.

2026-12-02부터 비공개 원본의 **유일한 원본은 대장 드라이브(wjdvuddb@gmail.com)의 `praypeace-archives-source.json`(같은 이름이 여럿이면 가장 최근 것)**이다.
(예전에는 Claude 프로젝트 zip에도 있었지만 이제 쓰지 않는다. 고칠 때마다 zip을 새로 올릴 필요가 없다.)

  python3 tools/source_bundle.py unpack <드라이브에서 받은 source.json> <폴더>   # 고치기 전에 풀기
  python3 tools/source_bundle.py pack   <폴더> <새 source.json>                 # 고친 뒤 다시 묶기

고치는 순서 (Claude):
  1) 드라이브에서 praypeace-archives-source.json 받기 → unpack
  2) 폴더의 json 고치기 → build_public.py → check_public.py → PR (공개 데이터)
  3) build_private.py로 praypeace-archives-private.json 만들기 (서고 서버가 읽는 관리자 묶음)
  4) pack → 두 파일 모두 드라이브(wjdvuddb@gmail.com)에 **같은 이름으로 새로 올리고**, 예전 것은 휴지통으로
     (Claude의 드라이브 연결은 남이 만든 파일 내용을 덮어쓰지 못한다. 서버와 이 도구는 같은 이름 중 '내 것'의 가장 최근 파일을 쓴다)
서고 서버가 매주 두 파일의 사본을 드라이브 '서고 백업' 폴더에 남긴다(최근 8개).
"""
import json, os, sys, datetime

def pack(folder, out):
    files = {}
    for n in sorted(os.listdir(folder)):
        if n.endswith('.json'):
            files[n[:-5]] = json.load(open(os.path.join(folder, n), encoding='utf-8'))
    if 'sessions' not in files:
        sys.exit('sessions.json이 없어요: ' + folder)
    o = {'kind': 'praypeace-archives-source', 'v': 1,
         'made': datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime('%Y-%m-%d %H:%M KST'),
         'counts': {k: (len(v) if isinstance(v, (list, dict)) else 1) for k, v in files.items()}, 'files': files}
    json.dump(o, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('묶음:', out, o['counts'])

def unpack(src, folder):
    o = json.load(open(src, encoding='utf-8'))
    if o.get('kind') != 'praypeace-archives-source':
        sys.exit('비공개 원본 묶음이 아니에요: ' + src)
    os.makedirs(folder, exist_ok=True)
    for k, v in o['files'].items():
        json.dump(v, open(os.path.join(folder, k + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('풀기:', folder, o.get('made'), o.get('counts'))

if __name__ == '__main__':
    if len(sys.argv) != 4 or sys.argv[1] not in ('pack', 'unpack'):
        sys.exit(__doc__)
    (pack if sys.argv[1] == 'pack' else unpack)(sys.argv[2], sys.argv[3])
