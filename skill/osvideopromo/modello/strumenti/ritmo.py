# Analisi del ritmo di un brano: BPM, fase, battiti e colpi di batteria (kick, snare, hihat).
# Uso: uv run --no-build --python 3.11 --with librosa --with scipy python ritmo.py <file audio>
# Scrive sullo stdout un solo JSON: { bpm, fase, battiti: [s], colpi: { kick: [s], snare: [s], hihat: [s] } }.
# Tutti gli istanti sono secondi (virgola mobile, 4 decimali): la conversione in fotogrammi si fa solo a valle.
# Il metodo è quello di music-beat-sync.md del catalogo di os-engine: griglia a minimi quadrati sui battiti trovati
# da beat_track (il valore di tempo che restituisce da solo può sbagliare del 2%), controllo metà/doppio, colpi di
# batteria per banda di frequenza sulla componente percussiva (hpss).
import json
import sys

import numpy as np
import librosa
from scipy.signal import butter, sosfilt

# Bande dei colpi di batteria (Hz). Lo snare vale se c'è energia sia nel corpo sia nella superficie di percussione.
BANDA_KICK = (40, 160)
BANDA_SNARE_CORPO = (150, 500)
BANDA_SNARE_SUPERFICIE = (1000, 3000)
BANDA_HIHAT = (6000, 14000)
TOLLERANZA_MS = 40  # un battito della griglia «colpisce» se un colpo cade entro questo scarto
# Tempi possibili per un battito da taglio. Nei brani con colpi a ogni ottavo (bgm/cat-walk, 130 bpm) la griglia doppia
# ha la stessa copertura dei kick e il controllo metà/doppio sceglieva 260 bpm (e senza il doppio, 65): fuori da
# questo intervallo non si va. Il tempo trovato da beat_track resta comunque un candidato.
BPM_MINIMO, BPM_MASSIMO = 70, 180


def inviluppo_banda(y, sr, basso, alto):
    """Forza degli attacchi nella banda [basso, alto] Hz: (inviluppo, istanti in secondi)."""
    alto = min(alto, sr / 2 * 0.95)
    sos = butter(4, [basso, alto], btype="band", fs=sr, output="sos")
    env = librosa.onset.onset_strength(y=sosfilt(sos, y), sr=sr)
    return env, librosa.times_like(env, sr=sr)


def picchi(env, tempi, soglia):
    """Istanti (s) dei massimi locali dell'inviluppo sopra la soglia relativa al suo massimo."""
    if env.max() <= 0:
        return []
    norm = env / env.max()
    scelti = librosa.util.peak_pick(norm, pre_max=3, post_max=3, pre_avg=5, post_avg=5, delta=0.05, wait=4)
    return [float(tempi[i]) for i in scelti if norm[i] >= soglia]


def adatta_griglia(battiti):
    """Retta t_i = t0 + i*T sui battiti trovati (minimi quadrati): (T, t0, residuo massimo in secondi)."""
    i = np.arange(len(battiti))
    A = np.vstack([i, np.ones_like(i)]).T
    (T, t0), *_ = np.linalg.lstsq(A, battiti, rcond=None)
    residuo = battiti - (t0 + i * T)
    return float(T), float(t0), float(np.abs(residuo).max())


def copertura(griglia, colpi):
    """Quota dei punti della griglia con un colpo entro la tolleranza."""
    if len(griglia) == 0 or len(colpi) == 0:
        return 0.0
    colpi = np.sort(np.asarray(colpi))
    pos = np.searchsorted(colpi, griglia)
    vicino = np.minimum(
        np.abs(colpi[np.clip(pos, 0, len(colpi) - 1)] - griglia),
        np.abs(colpi[np.clip(pos - 1, 0, len(colpi) - 1)] - griglia),
    )
    return float(np.mean(vicino <= TOLLERANZA_MS / 1000))


def griglia_di(T, t0, durata):
    """Istanti t0 + n*T dentro la durata, riportando la fase al primo battito dopo lo zero."""
    fase = t0 % T
    n = int(np.floor((durata - fase) / T)) + 1
    return fase, fase + np.arange(max(n, 0)) * T


def analizza(percorso):
    y, sr = librosa.load(percorso, sr=None, mono=True)
    durata = len(y) / sr
    # componente percussiva: negli arrangiamenti ricchi di voce e basso l'attacco della batteria altrimenti si perde
    perc = librosa.effects.hpss(y)[1]

    _, battiti = librosa.beat.beat_track(y=perc, sr=sr, tightness=400, units="time")
    if len(battiti) < 8:
        raise RuntimeError("battiti trovati troppo pochi per misurare il ritmo")
    T, t0, _ = adatta_griglia(np.asarray(battiti))

    # colpi per classe
    env_k, t_env = inviluppo_banda(perc, sr, *BANDA_KICK)
    kick = picchi(env_k, t_env, 0.35)
    env_sc, _ = inviluppo_banda(perc, sr, *BANDA_SNARE_CORPO)
    env_ss, _ = inviluppo_banda(perc, sr, *BANDA_SNARE_SUPERFICIE)
    # servono entrambe le bande: il minimo (dopo la normalizzazione) lascia i soli attacchi presenti in tutte e due
    snare = picchi(np.minimum(env_sc / max(env_sc.max(), 1e-9), env_ss / max(env_ss.max(), 1e-9)), t_env, 0.3)
    env_h, _ = inviluppo_banda(perc, sr, *BANDA_HIHAT)
    hihat = picchi(env_h, t_env, 0.3)

    # metà / doppio: si prova 0.5x, 1x e 2x e vince la griglia con più kick sui suoi punti (a parità resta 1x)
    migliore, punteggio = 1.0, -1.0
    for fattore in (1.0, 0.5, 2.0):
        if fattore != 1.0 and not BPM_MINIMO <= 60.0 / (T * fattore) <= BPM_MASSIMO:
            continue
        _, g = griglia_di(T * fattore, t0, durata)
        p = copertura(g, kick if len(kick) else picchi(env_k, t_env, 0.0))
        if p > punteggio * 1.08 or punteggio < 0:
            migliore, punteggio = fattore, p
    T *= migliore

    fase, griglia = griglia_di(T, t0, durata)
    arrotonda = lambda v: [round(float(x), 4) for x in v]
    return {
        "bpm": round(60.0 / T, 2),
        "fase": round(float(fase), 4),
        "battiti": arrotonda(griglia),
        "colpi": {"kick": arrotonda(kick), "snare": arrotonda(snare), "hihat": arrotonda(hihat)},
    }


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("uso: ritmo.py <file audio>", file=sys.stderr)
        sys.exit(2)
    try:
        print(json.dumps(analizza(sys.argv[1])))
    except Exception as e:  # il messaggio arriva a ritmo.mjs, che passa ai bpm del catalogo
        print(f"analisi non riuscita: {e}", file=sys.stderr)
        sys.exit(1)
