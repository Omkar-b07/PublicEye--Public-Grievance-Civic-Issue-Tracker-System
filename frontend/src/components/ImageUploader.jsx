import { useEffect, useRef } from 'react';
import { Upload, X } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ImageUploader({ selectedImage, onImageChange }) {
  const preview = useRef(null);
  useEffect(() => {
    if (selectedImage) {
      const url = URL.createObjectURL(selectedImage);
      preview.current.src = url;
      return () => URL.revokeObjectURL(url);
    }
  }, [selectedImage]);

  function select(file) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type) || file.size > 10 * 1024 ** 2) {
      toast.error('Choose a JPEG, PNG, GIF or WebP image up to 10 MB.');
      return;
    }
    onImageChange(file);
  }

  return <div className="stack">
    <strong>Photo <small>(optional)</small></strong>
    {selectedImage ? <div className="preview">
      <img ref={preview} alt="Report attachment preview" />
      <button type="button" className="btn" onClick={() => onImageChange(null)}><X size={16} />Remove</button>
    </div> : <label className="upload" onDragOver={e => e.preventDefault()} onDrop={e => {
      e.preventDefault();
      select(e.dataTransfer.files[0]);
    }}>
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={e => select(e.target.files[0])} />
      <Upload size={22} />Choose a photo or drop it here
      <small>JPEG, PNG, GIF or WebP up to 10 MB</small>
    </label>}
  </div>;
}
