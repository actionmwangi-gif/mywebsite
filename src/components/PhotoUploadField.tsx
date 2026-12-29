import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { User } from 'firebase/auth';
import { Loader2, RotateCcw, Upload } from 'lucide-react';
import { isValidImageUrl, uploadAdminImage } from '../lib/photoUpload';

interface PhotoUploadFieldProps {
  label: string;
  value: string;
  defaultPreviewUrl: string;
  user: User;
  onChange: (nextUrl: string) => void;
  previewShape?: 'landscape' | 'circle';
  helperText?: string;
}

export function PhotoUploadField({
  label,
  value,
  defaultPreviewUrl,
  user,
  onChange,
  previewShape = 'landscape',
  helperText,
}: PhotoUploadFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const previewSrc = value.trim() && isValidImageUrl(value) ? value.trim() : defaultPreviewUrl;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setUploading(true);
    try {
      const uploadedUrl = await uploadAdminImage(file, user);
      onChange(uploadedUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">{label}</span>
        {value.trim() && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              onChange('');
            }}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-700 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Reset Default</span>
          </button>
        )}
      </div>

      <div className="flex items-start gap-3.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
        <div
          className={`overflow-hidden bg-slate-900 border border-slate-200 shrink-0 ${
            previewShape === 'circle'
              ? 'w-14 h-14 rounded-full bg-white p-0.5'
              : 'w-24 h-16 rounded-lg'
          }`}
        >
          <img
            src={previewSrc}
            alt={label}
            className={`w-full h-full ${
              previewShape === 'circle' ? 'object-contain rounded-full' : 'object-cover'
            }`}
          />
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {uploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replace Photo</span>
                </>
              )}
            </button>
            {helperText && <span className="text-[11px] text-slate-500">{helperText}</span>}
          </div>

          <input
            type="text"
            maxLength={500}
            value={value}
            onChange={(e) => {
              setErrorMsg('');
              onChange(e.target.value);
            }}
            placeholder="Or paste an image URL (https://...)"
            aria-label={`${label} URL`}
            className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/30 focus:border-blue-700"
          />

          {errorMsg && <p className="text-[11px] text-red-700">{errorMsg}</p>}
        </div>
      </div>
    </div>
  );
}
