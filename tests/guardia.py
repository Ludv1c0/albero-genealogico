#!/usr/bin/env python3
"""Esegue un comando sorvegliandone la memoria (macOS): se esagera lo ferma e avvisa.

Uso:  python3 -I tests/guardia.py [--gb 2.5] [--sec 600] -- comando argomenti...

Conta la memoria "fisica" (footprint, quella compressa compresa) del comando e di tutti
i suoi figli, Chrome headless incluso. Ferma solo il gruppo di processi che ha avviato.
Esce con 99 se e' intervenuta.
"""
import ctypes, ctypes.util, os, signal, subprocess, sys, time

lib = ctypes.CDLL(ctypes.util.find_library('proc') or '/usr/lib/libproc.dylib')


class Uso(ctypes.Structure):            # rusage_info_v0
    _fields_ = [('uuid', ctypes.c_uint8 * 16)] + [(n, ctypes.c_uint64) for n in (
        'utente', 'sistema', 'sveglie', 'interrupt', 'pagein', 'wired', 'residente', 'footprint', 'inizio', 'fine')]


def footprint(pid):
    u = Uso()
    return u.footprint if lib.proc_pid_rusage(pid, 0, ctypes.byref(u)) == 0 else 0


def famiglia(radice):
    righe = subprocess.run(['ps', '-axo', 'pid=,ppid=,pgid='], capture_output=True, text=True).stdout.split('\n')
    proc = [tuple(map(int, r.split())) for r in righe if r.strip()]
    nostri = {p for p, _, g in proc if g == radice} | {radice}
    while True:
        nuovi = {p for p, pp, _ in proc if pp in nostri} - nostri
        if not nuovi:
            return nostri
        nostri |= nuovi


def pressione():
    r = subprocess.run(['sysctl', '-n', 'kern.memorystatus_vm_pressure_level'], capture_output=True, text=True)
    return int(r.stdout or 1)           # 1 normale, 2 attenzione, 4 critica


def ferma(pids):
    for s in (signal.SIGTERM, signal.SIGKILL):
        for p in pids:
            try:
                os.kill(p, s)
            except OSError:
                pass
        time.sleep(1)


def main():
    a, gb, sec = sys.argv[1:], 2.5, 600.0
    while a and a[0] != '--':
        if a[0] == '--gb':
            gb, a = float(a[1]), a[2:]
        elif a[0] == '--sec':
            sec, a = float(a[1]), a[2:]
        else:
            sys.exit(__doc__)
    if len(a) < 2:
        sys.exit(__doc__)
    if pressione() >= 4:
        sys.exit('GUARDIA: memoria del Mac gia\' critica, non avvio nulla.')
    figlio = subprocess.Popen(a[1:], start_new_session=True)
    inizio, picco, motivo, visti = time.time(), 0, '', set()
    try:
        while figlio.poll() is None:
            visti = famiglia(figlio.pid)
            tot = sum(footprint(p) for p in visti) / 2**30
            picco = max(picco, tot)
            if tot > gb:
                motivo = f'memoria {tot:.1f} GB oltre il limite di {gb} GB'
            elif time.time() - inizio > sec:
                motivo = f'durata oltre {sec:.0f} secondi'
            elif pressione() >= 4 and tot > 0.5:
                motivo = f'pressione di memoria critica (comando a {tot:.1f} GB)'
            if motivo:
                break
            time.sleep(0.5)
    finally:
        if motivo or figlio.poll() is None:
            ferma(famiglia(figlio.pid) | visti)
    print(f'GUARDIA: picco {picco:.2f} GB, {time.time() - inizio:.0f} s', file=sys.stderr)
    if motivo:
        print('GUARDIA: ALLARME, comando fermato:', motivo, file=sys.stderr)
        subprocess.run(['osascript', '-e', f'display notification "{motivo}" with title "Guardia memoria: comando fermato" sound name "Basso"'],
                       capture_output=True)
        sys.exit(99)
    sys.exit(figlio.returncode)


if __name__ == '__main__':
    main()
