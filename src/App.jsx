import { useState, useEffect, useRef, useCallback } from "react";
import { storage, db } from "./firebase.js";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import {
  collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, getDocs, writeBatch,
} from "firebase/firestore";

const ADMIN_PASSWORD = "wedding2026";

function App() {
  const isAdminRoute = window.location.search.includes("admin");

  const [photos, setPhotos] = useState([]);
  const [adminAuthed, setAdminAuthed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [toast, setToast] = useState(null);
  const [uploadProgress, setUploadProgress] = useState({ done: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef(null);

  // Real-time listener — all guests see new photos instantly
  useEffect(() => {
    const q = query(collection(db, "photos"), orderBy("uploadedAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setPhotos(data);
      setLoading(false);
    }, (err) => {
      console.error("Firestore error:", err);
      setLoading(false);
    });
    return unsub;
  }, []);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleFiles = useCallback(async (files) => {
    if (!files?.length) return;
    setUploading(true);
    const total = files.length;
    let done = 0;
    setUploadProgress({ done: 0, total });

    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      try {
        // Upload original to Firebase Storage
        const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${file.name}`;
        const storageRef = ref(storage, `wedding-photos/${filename}`);
        await uploadBytes(storageRef, file);
        const url = await getDownloadURL(storageRef);

        // Save metadata to Firestore
        await addDoc(collection(db, "photos"), {
          url,
          storagePath: `wedding-photos/${filename}`,
          name: file.name,
          uploadedAt: new Date().toISOString(),
        });

        done++;
        setUploadProgress({ done, total });
      } catch (err) {
        console.error("Upload error:", err);
      }
    }

    setUploading(false);
    setUploadProgress({ done: 0, total: 0 });
    showToast(`${done} photo${done > 1 ? "s" : ""} uploaded!`);
  }, []);

  const handleDrop = (e) => {
    e.preventDefault();
    handleFiles(e.dataTransfer.files);
  };

  const deletePhoto = async (photo) => {
    try {
      // Delete from Storage
      const storageRef = ref(storage, photo.storagePath);
      await deleteObject(storageRef);
      // Delete from Firestore
      await deleteDoc(doc(db, "photos", photo.id));
      showToast("Photo deleted", "danger");
      if (lightbox === photo.id) setLightbox(null);
    } catch (err) {
      console.error("Delete error:", err);
      showToast("Delete failed", "danger");
    }
  };

  const clearAll = async () => {
    if (!confirm("Delete ALL photos? This cannot be undone.")) return;
    try {
      const snap = await getDocs(collection(db, "photos"));
      // Delete all storage files
      for (const d of snap.docs) {
        try {
          await deleteObject(ref(storage, d.data().storagePath));
        } catch (e) { /* file may already be gone */ }
      }
      // Batch delete all Firestore docs
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      showToast("All photos cleared", "danger");
    } catch (err) {
      console.error("Clear error:", err);
      showToast("Clear failed", "danger");
    }
  };

  // Admin login screen
  if (isAdminRoute && !adminAuthed) {
    return (
      <div style={appStyle}>
        <Header count={photos.length} />
        <AdminLogin onAuth={() => setAdminAuthed(true)} />
        <style>{globalCSS}</style>
      </div>
    );
  }

  const currentPhoto = photos.find((p) => p.id === lightbox);

  return (
    <div style={appStyle}>
      {/* Toast */}
      {toast && (
        <div style={{
          position: "fixed", top: 20, left: "50%", transform: "translateX(-50%)",
          background: toast.type === "danger" ? danger : success,
          color: "#fff", padding: "12px 28px", borderRadius: 40, zIndex: 9999,
          fontSize: 14, fontWeight: 500, boxShadow: "0 8px 30px rgba(0,0,0,0.15)",
          animation: "slideDown 0.3s ease",
        }}>
          {toast.msg}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && currentPhoto && (
        <div onClick={() => setLightbox(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 9000,
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
          padding: 20,
        }}>
          <button onClick={() => setLightbox(null)} style={{
            position: "absolute", top: 16, right: 16, width: 44, height: 44,
            borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.15)",
            color: "#fff", cursor: "pointer", fontSize: 24, zIndex: 1,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>×</button>
          <img src={currentPhoto.url} alt=""
            style={{ maxWidth: "100%", maxHeight: "85vh", borderRadius: 4, objectFit: "contain" }} />
          {isAdminRoute && adminAuthed && (
            <button onClick={(e) => { e.stopPropagation(); deletePhoto(currentPhoto); }}
              style={{
                position: "absolute", bottom: 40, background: danger, color: "#fff",
                border: "none", padding: "14px 36px", borderRadius: 40, cursor: "pointer", fontSize: 14,
                fontFamily: "'Questrial', sans-serif",
              }}>
              Delete Photo
            </button>
          )}
        </div>
      )}

      <div style={{ maxWidth: 500, margin: "0 auto", padding: "12px 12px 40px" }}>
        <Header count={photos.length} />

        {/* Admin toolbar */}
        {isAdminRoute && adminAuthed && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
            <p style={{ fontSize: 13, color: accent, fontWeight: 500, margin: 0 }}>Admin Mode</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={clearAll} style={pillBtn(danger)}>Delete All</button>
              <button onClick={() => setAdminAuthed(false)} style={pillBtn(textLight)}>Log Out</button>
            </div>
          </div>
        )}

        {/* Upload Zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); }}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${borderColor}`,
            borderRadius: 16, padding: "36px 20px", textAlign: "center",
            cursor: "pointer", transition: "all 0.3s ease", marginBottom: 24,
            WebkitTapHighlightColor: "transparent",
          }}
        >
          <input ref={fileInputRef} type="file" multiple accept="image/*"
            style={{ display: "none" }}
            onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }} />

          {uploading ? (
            <div>
              <div style={{ width: 200, height: 4, background: borderColor, borderRadius: 4, margin: "0 auto 16px", overflow: "hidden" }}>
                <div style={{
                  width: `${uploadProgress.total ? (uploadProgress.done / uploadProgress.total) * 100 : 0}%`,
                  height: "100%", background: accent, borderRadius: 4, transition: "width 0.3s",
                }} />
              </div>
              <p style={{ color: textLight, fontSize: 14 }}>
                Uploading {uploadProgress.done} of {uploadProgress.total}...
              </p>
            </div>
          ) : (
            <>
              <div style={{ fontSize: 36, marginBottom: 8, opacity: 0.3 }}>📷</div>
              <p style={{ ...headingStyle, fontSize: 20, margin: "0 0 6px" }}>Add Your Photos</p>
              <p style={{ color: textLight, fontSize: 12, marginBottom: 14 }}>
                Tap below to select from your camera roll
              </p>
              <span style={{
                display: "inline-block", padding: "12px 32px", background: accent,
                color: "#fff", borderRadius: 40, fontSize: 14, fontWeight: 500,
                fontFamily: "'Questrial', sans-serif",
              }}>
                Choose Photos
              </span>
            </>
          )}
        </div>

        {/* Gallery */}
        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: textLight }}>
            <p style={{ fontSize: 14 }}>Loading photos...</p>
          </div>
        ) : photos.length > 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4 }}>
            {photos.map((photo, i) => (
              <div key={photo.id} style={{ position: "relative", aspectRatio: "1", borderRadius: 6, overflow: "hidden", background: "#eee" }}>
                <img src={photo.url} alt={photo.name || ""} onClick={() => setLightbox(photo.id)}
                  loading="lazy"
                  style={{
                    width: "100%", height: "100%", objectFit: "cover", cursor: "zoom-in", display: "block",
                    animation: `fadeIn 0.4s ease ${Math.min(i * 0.04, 0.4)}s both`,
                  }} />
                {isAdminRoute && adminAuthed && (
                  <button onClick={() => deletePhoto(photo)} style={{
                    position: "absolute", top: 6, right: 6, width: 28, height: 28,
                    borderRadius: "50%", border: "none", background: "rgba(196,91,91,0.9)",
                    color: "#fff", cursor: "pointer", fontSize: 15, display: "flex",
                    alignItems: "center", justifyContent: "center", lineHeight: 1,
                  }}>×</button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "60px 20px", color: textLight }}>
            <p style={{ ...headingStyle, fontSize: 20, marginBottom: 8 }}>No photos yet</p>
            <p style={{ fontSize: 13 }}>Be the first to share a memory!</p>
          </div>
        )}
      </div>

      <style>{globalCSS}</style>
    </div>
  );
}

function Header({ count }) {
  return (
    <div style={{ textAlign: "center", marginBottom: 24, marginTop: 8 }}>
      <p style={{ fontSize: 13, color: accent, letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 4 }}>
        Auva & Kevin
      </p>
      <h1 style={{ ...headingStyle, fontSize: "clamp(1.8rem, 5.5vw, 3rem)", margin: "0 0 6px", color: textColor }}>
        Our Wedding Album
      </h1>
      <div style={{ width: 60, height: 1.5, background: accent, margin: "0 auto 8px" }} />
      <p style={{ color: textLight, fontSize: 14 }}>
        {count} photo{count !== 1 ? "s" : ""} shared
      </p>
    </div>
  );
}

function AdminLogin({ onAuth }) {
  const [pw, setPw] = useState("");
  const [error, setError] = useState(false);

  const handleLogin = () => {
    if (pw === ADMIN_PASSWORD) {
      onAuth();
    } else {
      setError(true);
      setTimeout(() => setError(false), 2000);
    }
  };

  return (
    <div style={{ maxWidth: 360, margin: "40px auto", textAlign: "center", padding: "0 20px" }}>
      <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.2 }}>🔒</div>
      <h2 style={{ ...headingStyle, fontSize: 24, marginBottom: 8 }}>Admin Access</h2>
      <p style={{ color: textLight, fontSize: 13, marginBottom: 24 }}>
        Enter your password to manage photos
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          type="password"
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          placeholder="Password"
          style={{
            flex: 1, padding: "14px 16px", border: `1.5px solid ${error ? danger : borderColor}`,
            borderRadius: 12, fontSize: 16, outline: "none", fontFamily: "'Questrial', sans-serif",
            background: "transparent", transition: "border-color 0.2s",
          }}
        />
        <button onClick={handleLogin} style={{
          padding: "14px 24px", background: accent, color: "#fff", border: "none",
          borderRadius: 12, cursor: "pointer", fontFamily: "'Questrial', sans-serif", fontSize: 16,
        }}>
          Enter
        </button>
      </div>
      {error && <p style={{ color: danger, fontSize: 12, marginTop: 10 }}>Incorrect password. Try again.</p>}
    </div>
  );
}

// Theme
const accent = "#c9a87c";
const textColor = "#2c2c2c";
const textLight = "#7a7a7a";
const borderColor = "#e8e4df";
const danger = "#c45b5b";
const success = "#6b9e7a";

const headingStyle = {
  fontFamily: "'Cormorant Garamond', serif",
  fontWeight: 300,
  letterSpacing: "0.04em",
};

const appStyle = {
  fontFamily: "'Questrial', sans-serif",
  background: "#faf8f5",
  minHeight: "100vh",
  color: textColor,
};

const pillBtn = (color) => ({
  padding: "8px 20px", background: "transparent", border: `1.5px solid ${color}`,
  color, borderRadius: 40, cursor: "pointer", fontSize: 12, fontFamily: "'Questrial', sans-serif",
});

const globalCSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=Questrial&display=swap');
  @keyframes fadeIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
  @keyframes slideDown { from { opacity: 0; transform: translate(-50%, -20px); } to { opacity: 1; transform: translate(-50%, 0); } }
  * { box-sizing: border-box; }
  body { margin: 0; background: #faf8f5; }
  input { font-size: 16px !important; }
`;

export default App;
