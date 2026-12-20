import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  initNewPackage,
  loadPackageForEdit,
  saveEditorPackage,
  setActiveTab,
  validateEditor,
  clearValidation,
} from '../store/slices/editorSlice';
import { fetchPackages } from '../store/slices/packagesSlice';
import { pushToast } from '../store/slices/uiSlice';
import { AppBar } from '../components/AppBar';
import { EditorGui } from './editor/EditorGui';
import { EditorCode } from './editor/EditorCode';

export function EditorPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const editor = useAppSelector((s) => s.editor);

  useEffect(() => {
    dispatch(clearValidation());
    if (id) {
      dispatch(loadPackageForEdit(id));
    } else {
      dispatch(initNewPackage());
    }
  }, [id, dispatch]);

  const handleSave = async () => {
    try {
      await dispatch(saveEditorPackage()).unwrap();
      dispatch(pushToast({ message: 'Paket tersimpan', kind: 'success' }));
      dispatch(fetchPackages());
      navigate('/home');
    } catch (e) {
      const msg = String(e);
      try {
        const parsed = JSON.parse(msg) as string[];
        dispatch(pushToast({ message: parsed[0] ?? 'Validasi gagal', kind: 'error' }));
      } catch {
        dispatch(pushToast({ message: msg, kind: 'error' }));
      }
    }
  };

  const handleValidate = async () => {
    try {
      await dispatch(validateEditor()).unwrap();
    } catch (e) {
      dispatch(pushToast({ message: String(e), kind: 'error' }));
    }
  };

  if (editor.loading) {
    return (
      <div className="app-shell">
        <AppBar title="Loading..." onBack={() => navigate(-1)} />
        <div className="content">Memuat paket...</div>
      </div>
    );
  }

  if (editor.error && !editor.loaded) {
    return (
      <div className="app-shell">
        <AppBar title="Error" onBack={() => navigate(-1)} />
        <div className="content">
          <div className="error-box">{editor.error}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <AppBar
        title={id ? `Edit: ${editor.meta.nama}` : 'Paket Baru'}
        onBack={() => navigate(-1)}
        actions={
          <>
            <button className="icon-btn" onClick={handleValidate} title="Validasi" aria-label="Validasi">
              ✓
            </button>
            <button
              className="icon-btn"
              onClick={handleSave}
              disabled={editor.saving}
              title="Simpan" aria-label="Simpan"
            >
              {editor.saving ? '…' : '💾'}
            </button>
          </>
        }
      />

      <div style={{ display: 'flex', borderBottom: '1px solid var(--hairline)', background: 'var(--surface-card)' }}>
        <button
          className={`editor-tab ${editor.activeTab === 'gui' ? 'active' : ''}`}
          onClick={() => dispatch(setActiveTab('gui'))}
        >
          🎨 GUI
        </button>
        <button
          className={`editor-tab ${editor.activeTab === 'code' ? 'active' : ''}`}
          onClick={() => dispatch(setActiveTab('code'))}
        >
          {'</>'} Code
        </button>
      </div>

      {editor.validation && !editor.validation.ok && (
        <div className="error-box" style={{ margin: 12 }}>
          <strong>Validasi gagal:</strong>
          <ul style={{ margin: '6px 0 0 20px', padding: 0, fontSize: 13 }}>
            {editor.validation.errors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        </div>
      )}

      {editor.validation && editor.validation.ok && (
        <div className="feedback correct" style={{ margin: 12 }}>
          Validasi OK · {editor.validation.step_count} tahap · {editor.validation.question_count} soal
        </div>
      )}

      {editor.activeTab === 'gui' ? <EditorGui /> : <EditorCode />}
    </div>
  );
}
