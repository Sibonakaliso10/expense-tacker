import { useEffect, useState } from 'react';
import { Camera, Loader2, User } from 'lucide-react';
import { supabase } from '../supabaseClient';
import { Field, TextInput } from './ui';
import { ListSkeleton, RetryState } from './AsyncStates';

function ProfileCard({ onProfileSaved }) {
  const [userId, setUserId] = useState(null);
  const [profile, setProfile] = useState({ full_name: '', avatar_url: '' });
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      setLoading(true);
      setLoadError('');
      setToast(null);
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        console.error('Failed loading profile session:', sessionError);
        if (!cancelled) {
          setLoadError('Could not load your profile.');
          setLoading(false);
        }
        return;
      }
      if (!session) {
        if (!cancelled) setLoading(false);
        return;
      }

      const currentUserId = session.user.id;
      if (!cancelled) setUserId(currentUserId);

      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, avatar_url')
        .eq('id', currentUserId)
        .single();

      if (cancelled) return;
      if (error && error.code !== 'PGRST116') {
        console.error('Failed loading profile:', error);
        setLoadError('Could not load your profile.');
      } else if (data) {
        setProfile(data);
        setFullName(data.full_name || '');
      }
      setLoading(false);
    };

    loadProfile();
    return () => {
      cancelled = true;
    };
  }, [retryKey]);

  const handleAvatarUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !userId) return;

    setUploading(true);
    setToast(null);
    const filePath = `${userId}/${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      console.error('Avatar upload failed:', uploadError);
      setToast({ tone: 'error', message: 'Failed to upload photo. Please try again.' });
      setUploading(false);
      event.target.value = '';
      return;
    }

    const { data: publicUrlData } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);
    const avatarUrl = publicUrlData.publicUrl;
    const { error: updateError } = await supabase
      .from('profiles')
      .upsert({ id: userId, avatar_url: avatarUrl });

    if (updateError) {
      console.error('Failed saving profile photo:', updateError);
      setToast({ tone: 'error', message: 'Photo uploaded, but could not save it to your profile.' });
    } else {
      const nextProfile = { ...profile, avatar_url: avatarUrl };
      setProfile(nextProfile);
      onProfileSaved?.(nextProfile);
      setToast({ tone: 'success', message: 'Profile photo saved.' });
    }
    setUploading(false);
    event.target.value = '';
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!userId) {
      setToast({ tone: 'error', message: 'Your session expired. Sign in again to save your profile.' });
      return;
    }

    setSaving(true);
    setToast(null);
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: userId, full_name: fullName.trim() });

    if (error) {
      console.error('Failed saving profile:', error);
      setToast({ tone: 'error', message: 'Could not save your profile. Please try again.' });
    } else {
      const nextProfile = { ...profile, full_name: fullName.trim() };
      setProfile(nextProfile);
      onProfileSaved?.(nextProfile);
      setToast({ tone: 'success', message: 'Profile saved.' });
    }
    setSaving(false);
  };

  return (
    <section className="dashboard-panel settings-section" aria-labelledby="profile-title">
      <h2 id="profile-title" className="panel-title">Profile</h2>
      {toast && (
        <p
          role={toast.tone === 'error' ? 'alert' : 'status'}
          className={`settings-toast settings-toast-${toast.tone}`}
        >
          {toast.message}
        </p>
      )}

      {loading ? (
        <ListSkeleton rows={2} label="Loading profile" />
      ) : loadError ? (
        <RetryState
          message={loadError}
          onRetry={() => setRetryKey((key) => key + 1)}
        />
      ) : (
        <>
          <div className="settings-profile-photo">
            <div className="settings-avatar">
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
              ) : (
                <User className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <label className="settings-photo-button">
              {uploading
                ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                : <Camera className="h-4 w-4" aria-hidden="true" />}
              {uploading ? 'Uploading…' : 'Change photo'}
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                disabled={uploading}
                className="sr-only"
              />
            </label>
          </div>

          <form onSubmit={handleSubmit} className="settings-form">
            <Field label="Name" id="full_name">
              <TextInput
                id="full_name"
                name="full_name"
                type="text"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value);
                  setToast(null);
                }}
                placeholder="Your name"
                autoComplete="name"
              />
            </Field>
            <button type="submit" disabled={saving || !userId} className="btn-primary">
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </form>
        </>
      )}
    </section>
  );
}

export default ProfileCard;
