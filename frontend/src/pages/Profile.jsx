import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import { Camera, ImageUp } from 'lucide-react';
import api, { getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Avatar, Field, Modal, PageHeader, Spinner } from '../components/ui';

const ROLE_LABELS = {
  ROLE_USER: 'Member',
  ROLE_ORGANIZATION_ADMIN: 'Organization admin',
  ROLE_ADMIN: 'Administrator',
};

function Toggle({ checked, onChange, disabled, id, label }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60 ${checked ? 'bg-canopy-500' : 'bg-line'}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
    </button>
  );
}

function CameraModal({ open, onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { width: 480, height: 480, facingMode: 'user' } })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
        setReady(true);
      })
      .catch(() => {
        toast.error("Camera access was blocked. Allow it in your browser settings, or upload a photo instead.");
        onClose();
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setReady(false);
    };
  }, [open, onClose]);

  const capture = () => {
    const video = videoRef.current;
    const size = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    ctx.translate(400, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, 400, 400);
    onCapture(canvas.toDataURL('image/jpeg', 0.85));
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Take a photo"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={capture} disabled={!ready}>
            Use this photo
          </button>
        </>
      }
    >
      <div className="relative aspect-square overflow-hidden rounded-lg bg-ink">
        <video ref={videoRef} autoPlay playsInline muted className="h-full w-full -scale-x-100 object-cover" />
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Spinner />
          </div>
        )}
      </div>
    </Modal>
  );
}

/** Downscale an uploaded image to a 400px square JPEG so profile photos stay small. */
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const size = Math.min(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 400;
      canvas.getContext('2d').drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 400, 400);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('unreadable'));
    img.src = url;
  });
}

const Profile = () => {
  const { user, updateUserState } = useAuth();
  const [photo, setPhoto] = useState(user?.profilePicture ?? '');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const fileRef = useRef(null);
  const { register, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm({
    defaultValues: { username: user?.username ?? '' },
  });
  const closeCamera = useCallback(() => setCameraOpen(false), []);
  const photoChanged = photo && photo !== user?.profilePicture;
  const processing = user?.profilePicture === 'uploading';

  // Login only stores the basics, so fetch the full profile once
  useEffect(() => {
    api
      .get('/api/users/me')
      .then((res) => {
        const fresh = res.data?.data;
        if (fresh) {
          updateUserState(fresh);
          setPhoto(fresh.profilePicture ?? '');
          reset({ username: fresh.username });
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While the photo is processing in the background, check back a few times
  useEffect(() => {
    if (!processing) return undefined;
    let tries = 0;
    const timer = setInterval(async () => {
      tries += 1;
      try {
        const fresh = (await api.get('/api/users/me')).data?.data;
        if (fresh && fresh.profilePicture !== 'uploading') {
          updateUserState(fresh);
          setPhoto(fresh.profilePicture ?? '');
          clearInterval(timer);
        }
      } catch {
        /* keep waiting */
      }
      if (tries >= 10) clearInterval(timer);
    }, 2000);
    return () => clearInterval(timer);
  }, [processing, updateUserState]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Choose an image file (JPG, PNG or WebP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('That image is over 8 MB. Choose a smaller one.');
      return;
    }
    try {
      setPhoto(await resizeImage(file));
    } catch {
      toast.error("We couldn't read that image. Try a different file.");
    }
  };

  const saveProfile = async (data) => {
    try {
      const res = await api.put('/api/users/me', {
        username: data.username.trim(),
        profilePicture: photoChanged ? photo : null,
      });
      const updated = res.data?.data;
      updateUserState({ ...user, ...updated });
      reset({ username: updated.username });
      toast.success(updated.profilePicture === 'uploading' ? 'Profile saved. Your photo will appear in a moment.' : 'Profile saved');
    } catch (err) {
      toast.error(getErrorMessage(err, "We couldn't save your profile."));
    }
  };

  const toggleEmails = async (value) => {
    setSavingPrefs(true);
    try {
      const res = await api.put('/api/users/me', { username: user.username, emailNotifications: value });
      updateUserState({ ...user, ...res.data?.data });
      toast.success(value ? 'Email updates turned on' : 'Email updates turned off');
    } catch (err) {
      toast.error(getErrorMessage(err, "We couldn't update your email settings."));
    } finally {
      setSavingPrefs(false);
    }
  };

  return (
    <>
      <PageHeader backTo="/dashboard" title="Profile" description="Your details, photo and email settings." />

      <div className="grid max-w-4xl gap-5 lg:grid-cols-[1fr_320px]">
        <form onSubmit={handleSubmit(saveProfile)} className="panel panel-pad space-y-6" noValidate>
          <div className="flex items-center gap-5">
            <div className="relative">
              <Avatar name={user?.username} src={photo} size={84} />
              {processing && (
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-white/70">
                  <Spinner />
                </span>
              )}
            </div>
            {user?.demo ? (
              <p className="text-[13px] text-muted">Photos are turned off in the demo.</p>
            ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary btn-sm" onClick={() => fileRef.current?.click()}>
                  <ImageUp size={15} /> Upload photo
                </button>
                <button type="button" className="btn-secondary btn-sm" onClick={() => setCameraOpen(true)}>
                  <Camera size={15} /> Use camera
                </button>
              </div>
              <p className="text-[13px] text-muted">{photoChanged ? 'New photo selected. Save to keep it.' : 'Square photos look best.'}</p>
              <input ref={fileRef} type="file" accept="image/*" onChange={onFile} className="hidden" />
            </div>
            )}
          </div>

          <Field label="Username" htmlFor="username" error={errors.username?.message}>
            <input
              id="username"
              className={`input ${errors.username ? 'input-invalid' : ''}`}
              autoComplete="username"
              {...register('username', {
                required: 'Enter a username',
                minLength: { value: 3, message: 'Use at least 3 characters' },
                maxLength: { value: 50, message: 'Use 50 characters or fewer' },
              })}
            />
          </Field>

          <Field label="Email" htmlFor="email" hint="Your email can't be changed here.">
            <input id="email" className="input" value={user?.email ?? ''} disabled readOnly />
          </Field>

          <div className="flex justify-end border-t border-line pt-5">
            <button type="submit" className="btn-primary" disabled={isSubmitting || (!isDirty && !photoChanged)}>
              {isSubmitting && <Spinner size={14} className="border-white/40 border-t-white" />}
              Save changes
            </button>
          </div>
        </form>

        <div className="space-y-5">
          <section className="panel panel-pad">
            <div className="flex items-start justify-between gap-4">
              <div>
                <label htmlFor="emails" className="font-semibold text-ink">
                  Email updates
                </label>
                <p className="mt-1 text-[13px] text-muted">Streak reminders, a weekly summary on Sundays, and a note when you earn a badge.</p>
              </div>
              <Toggle id="emails" label="Email updates" checked={!user?.demo && user?.emailNotifications !== false} onChange={toggleEmails} disabled={savingPrefs || user?.demo} />
            </div>
            <p className="mt-3 text-[13px] text-muted">{user?.demo ? "The demo doesn't send email." : 'Password reset emails are always sent.'}</p>
          </section>

          <section className="panel panel-pad text-sm">
            <h2 className="text-base font-semibold">Account</h2>
            <dl className="mt-3 space-y-2.5">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Role</dt>
                <dd className="text-ink">{ROLE_LABELS[user?.role] ?? user?.role}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Sign-in method</dt>
                <dd className="text-ink">{user?.demo ? 'Demo account' : user?.provider === 'GOOGLE' ? 'Google' : 'Email and password'}</dd>
              </div>
              {user?.organizationName && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Organization</dt>
                  <dd className="text-right text-ink">{user.organizationName}</dd>
                </div>
              )}
            </dl>
            {user?.provider !== 'GOOGLE' && !user?.demo && (
              <p className="mt-4 border-t border-line pt-4 text-[13px] text-muted">
                To change your password, use{' '}
                <Link to="/forgot-password" className="link">
                  reset password
                </Link>{' '}
                and we'll email you a link.
              </p>
            )}
          </section>
        </div>
      </div>

      <CameraModal open={cameraOpen} onClose={closeCamera} onCapture={setPhoto} />
    </>
  );
};

export default Profile;
