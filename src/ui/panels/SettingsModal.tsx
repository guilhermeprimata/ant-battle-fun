import { useState } from 'preact/hooks';
import type { Simulation } from '../../core/sim/simulation';
import { LOCALES, setLocale, t, type Locale } from '../../i18n';
import { Button, Modal } from '../components/Primitives';

export function SettingsModal({ sim, onClose, onMutate }: { sim: Simulation; onClose: () => void; onMutate: () => void }) {
  const st = sim.state.settings;
  const [note, setNote] = useState('');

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
        <Button size="sm" onClick={() => setNote(t('settings.savedSoon'))}>
          {t('settings.export')}
        </Button>
        <Button size="sm" onClick={() => setNote(t('settings.savedSoon'))}>
          {t('settings.import')}
        </Button>
        <Button size="sm" variant="danger" onClick={() => setNote(t('settings.savedSoon'))}>
          {t('settings.reset')}
        </Button>
      </div>
      {note && <span class="abf-muted">{note}</span>}
    </Modal>
  );
}
