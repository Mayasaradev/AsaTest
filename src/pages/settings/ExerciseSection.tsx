import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  setShuffleQuestions,
  setShuffleChoices,
  setShowHintBeforeAnswer,
  setExplanationMode,
  setDefaultTimerPerQuestion,
  setSkipWithoutAnswer,
  setTtsAutoPlay,
  persistSetting,
  type ExplanationMode,
} from '../../store/slices/settingsSlice';

function Switch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <div
      className={`switch ${on ? 'on' : ''}`}
      onClick={onToggle}
      role="switch"
      aria-checked={on}
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onToggle(); } }}
    />
  );
}

export function ExerciseSection() {
  const dispatch = useAppDispatch();
  const s = useAppSelector((st) => st.settings);

  const update = (key: string, value: string) => dispatch(persistSetting({ key, value }));

  return (
    <div>
      <div className="section-title">Soal &amp; Latihan</div>

      <div className="settings-row">
        <span>Acak urutan soal</span>
        <Switch
          on={s.shuffleQuestions}
          onToggle={() => {
            const v = !s.shuffleQuestions;
            dispatch(setShuffleQuestions(v));
            update('shuffle_questions', String(v));
          }}
        />
      </div>

      <div className="settings-row">
        <span>Acak urutan pilihan</span>
        <Switch
          on={s.shuffleChoices}
          onToggle={() => {
            const v = !s.shuffleChoices;
            dispatch(setShuffleChoices(v));
            update('shuffle_choices', String(v));
          }}
        />
      </div>

      <div className="settings-row">
        <span>Tampilkan hint sebelum jawab</span>
        <Switch
          on={s.showHintBeforeAnswer}
          onToggle={() => {
            const v = !s.showHintBeforeAnswer;
            dispatch(setShowHintBeforeAnswer(v));
            update('show_hint_before_answer', String(v));
          }}
        />
      </div>

      <div className="settings-row">
        <span>Pembahasan</span>
        <select
          value={s.explanationMode}
          onChange={(e) => {
            const v = e.target.value as ExplanationMode;
            dispatch(setExplanationMode(v));
            update('explanation_mode', v);
          }}
        >
          <option value="per-question">Per soal</option>
          <option value="end">Di akhir</option>
        </select>
      </div>

      <div className="settings-row">
        <span>Timer default per soal (detik, 0 = off)</span>
        <input
          type="number"
          min={0}
          max={3600}
          value={s.defaultTimerPerQuestion}
          onChange={(e) => {
            const v = Number(e.target.value);
            dispatch(setDefaultTimerPerQuestion(v));
            update('default_timer_per_question', String(v));
          }}
          style={{ width: 100 }}
        />
      </div>

      <div className="settings-row">
        <span>Izinkan skip tanpa jawab</span>
        <Switch
          on={s.skipWithoutAnswer}
          onToggle={() => {
            const v = !s.skipWithoutAnswer;
            dispatch(setSkipWithoutAnswer(v));
            update('skip_without_answer', String(v));
          }}
        />
      </div>

      <div className="section-title">Text-to-Speech</div>
      <div className="settings-row">
        <span>Auto-play TTS saat flip kartu</span>
        <Switch
          on={s.ttsAutoPlay}
          onToggle={() => {
            const v = !s.ttsAutoPlay;
            dispatch(setTtsAutoPlay(v));
            update('tts_auto_play', String(v));
          }}
        />
      </div>
    </div>
  );
}
