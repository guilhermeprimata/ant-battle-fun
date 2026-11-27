import { useState } from 'preact/hooks';
import { audioMixer } from '../../audio/mixer';
import { playSfx } from '../../audio/sfx';
import { exportSave, importSave } from '../../core/save/save';
import type { Simulation } from '../../core/sim/simulation';
import { createInitialState } from '../../core/state/state';
import { LOCALES, setLocale, t, type Locale } from '../../i18n';
import { clearStorage, saveToStorage } from '../../platform/storage';
import { Button, Modal } from '../components/Primitives';

export function SettingsModal({ sim, onClose, onMutate }: { sim: Simulation; onClose: () => void; onMutate: () => void }) {
  const st = sim.state.settings;
  const [note, setNote] = useState('');
  const [saveText, setSaveText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [showCredits, setShowCredits] = useState(false);

  const handleExport = async () => {
    const code = exportSave(sim.state, Date.now());
    setSaveText(code);
    setShowImport(false);
    try {
      await navigator.clipboard?.writeText(code);
      setNote(t('settings.copied'));
    } catch {
      setNote('');
    }
  };

  const handleImport = () => {
    try {
      const { state } = importSave(saveText);
      sim.state = state;
      setLocale(state.settings.locale);
      saveToStorage(state, Date.now());
      setNote(t('settings.importOk'));
      setShowImport(false);
      onMutate();
    } catch {
      setNote(t('settings.importError'));
    }
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setNote(t('settings.resetConfirm'));
      return;
    }
    clearStorage();
    sim.state = createInitialState(1);
    setLocale(sim.state.settings.locale);
    setConfirmReset(false);
    setNote('');
    onMutate();
    onClose();
  };

  return (
    <Modal title={t('tab.settings')} onClose={onClose}>
      <label class="abf-row">
        <span>{t('settings.language')}</span>
        <select
          value={st.locale}
          onChange={(e) => {
            const v = (e.target as HTMLSelectElement).value as Locale;
            st.locale = v;
            setLocale(v);
            saveToStorage(sim.state, Date.now());
            onMutate();
          }}
        >
          {LOCALES.map((l) => (
            <option key={l} value={l}>
              {t(`lang.${l}`)}
            </option>
          ))}
        </select>
      </label>

      <label class="abf-row">
        <span>{t('settings.music')}</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={st.musicVol}
          onInput={(e) => {
            st.musicVol = Number((e.target as HTMLInputElement).value);
            audioMixer.setMusicVol(st.musicVol);
            onMutate();
          }}
        />
      </label>

      <label class="abf-row">
        <span>{t('settings.sfx')}</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={st.sfxVol}
          onInput={(e) => {
            st.sfxVol = Number((e.target as HTMLInputElement).value);
            audioMixer.setSfxVol(st.sfxVol);
            playSfx('click');
            onMutate();
          }}
        />
      </label>

      <label class="abf-row">
        <span>{t('settings.notation')}</span>
        <select
          value={st.notation}
          onChange={(e) => {
            st.notation = (e.target as HTMLSelectElement).value as 'suffix' | 'scientific';
            onMutate();
          }}
        >
          <option value="suffix">{t('settings.notation.suffix')}</option>
          <option value="scientific">{t('settings.notation.scientific')}</option>
        </select>
      </label>

      <label class="abf-row">
        <span>{t('settings.uiScale', { n: st.uiScale })}</span>
        <input
          type="range"
          min="80"
          max="140"
          step="10"
          value={st.uiScale}
          onInput={(e) => {
            st.uiScale = Number((e.target as HTMLInputElement).value);
            onMutate();
          }}
        />
      </label>

      <label class="abf-row">
        <span>{t('settings.reduceMotion')}</span>
        <input
          type="checkbox"
          checked={st.reduceMotion}
          onChange={(e) => {
            st.reduceMotion = (e.target as HTMLInputElement).checked;
            onMutate();
          }}
        />
      </label>

      <label class="abf-row">
        <span>{t('settings.quality')}</span>
        <select
          value={st.quality ?? 'high'}
          onChange={(e) => {
            st.quality = (e.target as HTMLSelectElement).value as 'low' | 'med' | 'high';
            onMutate();
          }}
        >
          <option value="low">{t('settings.quality.low')}</option>
          <option value="med">{t('settings.quality.med')}</option>
          <option value="high">{t('settings.quality.high')}</option>
        </select>
      </label>

      <label class="abf-row">
        <span>{t('settings.colorblind')}</span>
        <input
          type="checkbox"
          checked={st.colorblind}
          onChange={(e) => {
            st.colorblind = (e.target as HTMLInputElement).checked;
            onMutate();
          }}
        />
      </label>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <Button size="sm" onClick={() => void handleExport()}>
          {t('settings.export')}
        </Button>
        <Button
          size="sm"
          onClick={() => {
            setShowImport(true);
            setSaveText('');
            setNote('');
          }}
        >
          {t('settings.import')}
        </Button>
        <Button size="sm" variant="danger" onClick={handleReset}>
          {t('settings.reset')}
        </Button>
        <Button size="sm" onClick={() => setShowCredits(!showCredits)}>
          {t('settings.credits')}
        </Button>
      </div>
      <span class="abf-muted" style={{ fontSize: '0.78em' }}>
        {t('shortcuts.hint')}
      </span>
      {showCredits && (
        <div class="abf-panel" data-testid="credits-box">
          <strong>Ant Battle &amp; Fun</strong>
          <span class="abf-muted">{t('credits.body')}</span>
          <span class="abf-muted" style={{ fontSize: '0.78em' }}>
            CC0 Assets: Kenney.nl (Isometric Landscape, UI Pack, Game Icons, UI/RPG/Digital SFX) · Music (CC0): Dylan_B (Flowerbed Fields), fluffrabbit (Happy Adventure), Juhani Junkala (Epic Boss Battle).
          </span>
        </div>
      )}

      {(saveText || showImport) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <textarea
            rows={3}
            value={saveText}
            onInput={(e) => setSaveText((e.target as HTMLTextAreaElement).value)}
            style={{ width: '100%', background: '#111c0c', color: '#fff', border: '1px solid var(--abf-border)', borderRadius: '6px', padding: '6px', fontSize: '12px', boxSizing: 'border-box' }}
          />
          {showImport && (
            <Button size="sm" variant="accent" onClick={handleImport}>
              {t('settings.importApply')}
            </Button>
          )}
        </div>
      )}
      {note && <span class="abf-muted">{note}</span>}
    </Modal>
  );
}
