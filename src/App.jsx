import { useState, useEffect, useRef, useCallback } from "react";

const ADMIN_PASSWORD = "wedding2026";
const STORAGE_KEY = "auva-kevin-wedding-photos";

function App() {
  // Admin mode activated by adding ?admin to the URL
  const isAdminRoute = window.location.search.includes("admin");
  
  const [photos, setPhotos] = useState([]);
  const [adminAuthed, setAdminAuthed] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [toast, setToast] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef(null);

  // Load photos from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setPhotos(JSON.parse(stored));
    } catch (e) { /* first load */ }
  }, []);

  // Save photos
  const savePhotos = (updated) => {
    setPhotos(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (e) { console.error("Storage full:", e); }
  };

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleFiles = useCallback(async (files) => {
    if (!files?.length) return;
    setUploading(true);
    setUploadProgress(0);
    const newPhotos = [];
    const total = files.length;
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith("image/")) continue;
      const dataUrl = await new Promise((res) => {
        const reader = new FileReader();
        reader.onload = (e) => res(e.target.result);
        reader.readAsDataURL(file);
      });

      // Resize for storage efficiency
      const thumb = await new Promise((res) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          const MAX = 800;
          let w = img.width, h = img.height;
          if (w > MAX || h > MAX) {
            if (w > h) { h = (h / w) * MAX; w = MAX; }
            else { w = (w / h) * MAX; h = MAX; }
          }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          res(canvas.toDataURL("image/jpeg", 0.8));
        };
        img.src = dataUrl;
      });

      newPhotos.push({
        id: Date.now() + "-" + Math.random().toString(36).slice(2, 8),
        data: thumb,
        name: file.name,
        uploadedAt: new Date().toISOString(),
      });
      setUploadProgress(Math.round(((i + 1) / total) * 100));
    }
    
    const updated = [...newPhotos, ...photos];
    savePhotos(updated);
    setUploading(false);
    setUploadProgress(0);
    showToast(`${newPhotos.length} photo${newPhotos.length > 1 ? "s" : ""} uploaded!`);
  }, [photos]);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  const deletePhoto = (id) => {
    const updated = photos.filter((p) => p.id !== id);
    savePhotos(updated);
    showToast("Photo deleted", "danger");
    if (lightbox === id) setLightbox(null);
  };

  const clearAll = () => {
    if (confirm("Delete ALL photos? This cannot be undone.")) {
      savePhotos([]);
      showToast("All photos cleared", "danger");
    }
  };

  // Show admin login if on admin route
  if (isAdminRoute && !adminAuthed) {
    return (
      <div style={appStyle}>
        <div style={{ textAlign: "center", marginTop: 12, marginBottom: 24 }}>
          <p style={{ fontSize: 13, color: accent, letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 4 }}>
            Auva & Kevin
          </p>
          <h1 style={{ ...headingStyle, fontSize: "clamp(1.8rem, 5.5vw, 3rem)", margin: "0 0 6px", color: textColor }}>
            Our Wedding Album
          </h1>
          <div style={{ width: 60, height: 1.5, background: accent, margin: "0 auto" }} />
        </div>
        <AdminLogin onAuth={() => setAdminAuthed(true)} />
        <style>{globalCSS}</style>
      </div>
    );
  }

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
      {lightbox && (
        <div onClick={() => setLightbox(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)", zIndex: 9000,
          display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
          padding: "20px",
        }}>
          <button onClick={() => setLightbox(null)} style={{
            position: "absolute", top: 16, right: 16, width: 40, height: 40,
            borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.15)",
            color: "#fff", cursor: "pointer", fontSize: 22, zIndex: 1,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>×</button>
          <img src={photos.find(p => p.id === lightbox)?.data} alt=""
            style={{ maxWidth: "100%", maxHeight: "85vh", borderRadius: 4, objectFit: "contain" }} />
          {isAdminRoute && adminAuthed && (
            <button onClick={(e) => { e.stopPropagation(); deletePhoto(lightbox); }}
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

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 24, marginTop: 8 }}>
          <p style={{ fontSize: 13, color: accent, letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 4 }}>
            Auva & Kevin
          </p>
          <h1 style={{ ...headingStyle, fontSize: "clamp(1.8rem, 5.5vw, 3rem)", margin: "0 0 6px", color: textColor }}>
            Our Wedding Album
          </h1>
          <div style={{ width: 60, height: 1.5, background: accent, margin: "0 auto 8px" }} />
          <p style={{ color: textLight, fontSize: 14 }}>
            {photos.length} photo{photos.length !== 1 ? "s" : ""} shared
          </p>
        </div>

        {/* Admin toolbar */}
        {isAdminRoute && adminAuthed && (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, flexWrap: "wrap", gap: 10 }}>
            <p style={{ fontSize: 13, color: accent, fontWeight: 500, margin: 0 }}>Admin Mode</p>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={clearAll} style={{
                padding: "8px 20px", background: "transparent", border: `1.5px solid ${danger}`,
                color: danger, borderRadius: 40, cursor: "pointer", fontSize: 12, fontFamily: "'Questrial', sans-serif",
              }}>
                Delete All
              </button>
              <button onClick={() => setAdminAuthed(false)} style={{
                padding: "8px 20px", background: "transparent", border: `1.5px solid ${borderColor}`,
                color: textLight, borderRadius: 40, cursor: "pointer", fontSize: 12, fontFamily: "'Questrial', sans-serif",
              }}>
                Log Out
              </button>
            </div>
          </div>
        )}

        {/* Upload Zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          style={{
            border: `2px dashed ${dragOver ? accent : borderColor}`,
            borderRadius: 16, padding: "36px 20px", textAlign: "center",
            cursor: "pointer", transition: "all 0.3s ease", marginBottom: 24,
            background: dragOver ? "rgba(201,168,124,0.06)" : "transparent",
            WebkitTapHighlightColor: "transparent",
          }}
        >
          <input ref={fileInputRef} type="file" multiple accept="image/*"
            style={{ display: "none" }}
            onChange={(e) => handleFiles(e.target.files)} />
          
          {uploading ? (
            <div>
              <div style={{ width: 200, height: 4, background: borderColor, borderRadius: 4, margin: "0 auto 16px", overflow: "hidden" }}>
                <div style={{ width: `${uploadProgress}%`, height: "100%", background: accent, borderRadius: 4, transition: "width 0.3s" }} />
              </div>
              <p style={{ color: textLight, fontSize: 14 }}>Uploading... {uploadProgress}%</p>
            </div>
          ) : (
            <>
              <div style={{ fontSize: 36, marginBottom: 8, opacity: 0.3 }}>📷</div>
              <p style={{ ...headingStyle, fontSize: 20, margin: "0 0 6px" }}>
                Add Your Photos
              </p>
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
        {photos.length > 0 ? (
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 4,
          }}>
            {photos.map((photo, i) => (
              <div key={photo.id} style={{ position: "relative", aspectRatio: "1", borderRadius: 6, overflow: "hidden" }}>
                <img src={photo.data} alt={photo.name} onClick={() => setLightbox(photo.id)}
                  style={{
                    width: "100%", height: "100%", objectFit: "cover", cursor: "zoom-in", display: "block",
                    animation: `fadeIn 0.4s ease ${Math.min(i * 0.05, 0.5)}s both`,
                  }} />
                {isAdminRoute && adminAuthed && (
                  <button onClick={() => deletePhoto(photo.id)} style={{
                    position: "absolute", top: 6, right: 6, width: 28, height: 28,
                    borderRadius: "50%", border: "none", background: "rgba(196,91,91,0.9)",
                    color: "#fff", cursor: "pointer", fontSize: 15, display: "flex",
                    alignItems: "center", justifyContent: "center", lineHeight: 1,
                  }}>
                    ×
                  </button>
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
        Enter your admin password to manage photos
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
      {error && (
        <p style={{ color: danger, fontSize: 12, marginTop: 10 }}>
          Incorrect password. Try again.
        </p>
      )}
    </div>
  );
}

// Theme
const accent = "#c9a87c";
const accentDark = "#a8845a";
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

const globalCSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400&family=Questrial&display=swap');
  @keyframes fadeIn {
    from { opacity: 0; transform: scale(0.95); }
    to { opacity: 1; transform: scale(1); }
  }
  @keyframes slideDown {
    from { opacity: 0; transform: translate(-50%, -20px); }
    to { opacity: 1; transform: translate(-50%, 0); }
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: #faf8f5; }
  input { font-size: 16px !important; }
`;

export default App;
