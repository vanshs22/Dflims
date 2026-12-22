#!/usr/bin/env python3
"""Measure a finished render. Usage: qa.py video.mp4 [--min 20 --max 65]"""
import argparse, json, re, subprocess, sys

def run(*cmd): return subprocess.run(cmd, capture_output=True, text=True, check=True)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('video'); ap.add_argument('--min', type=float, default=20); ap.add_argument('--max', type=float, default=65); a = ap.parse_args()
    info = json.loads(run('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', a.video).stdout)
    v = next(s for s in info['streams'] if s['codec_type'] == 'video'); dur = float(info['format']['duration']); bad = []
    if (v['width'], v['height']) != (1080, 1920): bad.append(f"size {v['width']}x{v['height']}, want 1080x1920")
    if v['r_frame_rate'] != '30/1': bad.append(f"fps {v['r_frame_rate']}, want 30")
    if not a.min <= dur <= a.max: bad.append(f'length {dur:.1f}s outside {a.min}-{a.max}')
    # skip the intentional fade in/out at both ends
    log = run('ffmpeg', '-hide_banner', '-ss', '0.4', '-i', a.video, '-t', str(max(dur - 0.9, 0.1)), '-vf', 'blackdetect=d=0.2,freezedetect=n=-60dB:d=1.2', '-an', '-f', 'null', '-').stderr
    bad += [f'black at {float(t) + 0.4:.1f}s' for t in re.findall(r'black_start:([\d.]+)', log)]
    bad += [f'frozen from {float(t) + 0.4:.1f}s' for t in re.findall(r'freeze_start: ([\d.]+)', log)]
    if not any(s['codec_type'] == 'audio' for s in info['streams']): bad.append('no audio')
    else:
        log = run('ffmpeg', '-hide_banner', '-i', a.video, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-').stderr
        summary = log[log.rfind('Summary:'):]
        lufs = float(re.search(r'I:\s+(-?[\d.]+) LUFS', summary)[1]); peak = float(re.search(r'Peak:\s+(-?[\d.]+|-inf) dBFS', summary)[1])
        if not -17 <= lufs <= -12: bad.append(f'loudness {lufs} LUFS, want about -14')
        if peak > -0.5: bad.append(f'true peak {peak} dBFS, clipping risk')
    print('\n'.join(bad) or 'QA OK'); sys.exit(1 if bad else 0)

if __name__ == '__main__': main()
