use crate::parser::ParserError;
use std::io::{Cursor, Read};
use std::path::PathBuf;

/// Ekstrak file-file dari ZIP ke dalam direktori target.
/// Melindungi dari path traversal (misal `../../etc/passwd`).
pub fn extract_zip(bytes: &[u8], target_dir: &std::path::Path) -> Result<(), ParserError> {
    let mut archive =
        zip::ZipArchive::new(Cursor::new(bytes)).map_err(|e| ParserError::Zip(e.to_string()))?;

    for i in 0..archive.len() {
        let mut file = archive
            .by_index(i)
            .map_err(|e| ParserError::Zip(e.to_string()))?;

        // zip 9.x: file.name() returns Result<Cow<str>, ZipError>
        let name = file
            .name()
            .map_err(|e| ParserError::Zip(e.to_string()))?
            .to_string();

        if name.contains("..") || name.starts_with('/') || name.starts_with('\\') {
            return Err(ParserError::PathTraversal(name));
        }

        let rel_path = PathBuf::from(&name);
        let out_path = target_dir.join(&rel_path);

        if file.is_dir() {
            std::fs::create_dir_all(&out_path).map_err(|e| ParserError::Io(e.to_string()))?;
            continue;
        }

        if let Some(parent) = out_path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| ParserError::Io(e.to_string()))?;
        }

        let mut buf = Vec::with_capacity(file.size() as usize);
        file.read_to_end(&mut buf)
            .map_err(|e| ParserError::Io(e.to_string()))?;
        std::fs::write(&out_path, buf).map_err(|e| ParserError::Io(e.to_string()))?;
    }

    Ok(())
}

/// Baca daftar nama file dalam ZIP tanpa ekstrak.
pub fn list_zip_entries(bytes: &[u8]) -> Result<Vec<String>, ParserError> {
    let mut archive =
        zip::ZipArchive::new(Cursor::new(bytes)).map_err(|e| ParserError::Zip(e.to_string()))?;
    let mut names = Vec::new();
    for i in 0..archive.len() {
        if let Ok(file) = archive.by_index(i) {
            if let Ok(n) = file.name() {
                names.push(n.to_string());
            }
        }
    }
    Ok(names)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn make_zip(entries: &[(&str, &[u8])]) -> Vec<u8> {
        let mut buf = Vec::new();
        {
            let mut writer = zip::ZipWriter::new(Cursor::new(&mut buf));
            let opts: zip::write::FileOptions<()> = zip::write::FileOptions::default();
            for (name, content) in entries {
                writer.start_file(*name, opts).unwrap();
                writer.write_all(content).unwrap();
            }
            writer.finish().unwrap();
        }
        buf
    }

    #[test]
    fn extracts_simple_zip() {
        let bytes = make_zip(&[("a.txt", b"hello"), ("b.txt", b"world")]);
        let dir = tempfile::tempdir().unwrap();
        extract_zip(&bytes, dir.path()).unwrap();
        let a = std::fs::read_to_string(dir.path().join("a.txt")).unwrap();
        assert_eq!(a, "hello");
    }

    #[test]
    fn rejects_path_traversal() {
        let bytes = make_zip(&[("../../etc/passwd", b"evil")]);
        let dir = tempfile::tempdir().unwrap();
        let err = extract_zip(&bytes, dir.path()).unwrap_err();
        assert!(matches!(err, ParserError::PathTraversal(_)));
    }
}
