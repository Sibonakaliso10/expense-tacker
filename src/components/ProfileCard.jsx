// Reusable profile component with two render modes:
// - variant="compact": small avatar + name, embedded in Sidebar
// - variant="full" (default): full edit form, embedded in Settings

import { useState, useEffect } from 'react';
import { User, Camera, Loader2 } from 'lucide-react';
import { supabase } from '../supabaseClient';

const inputClasses = 'input-field input-field-icon';

  // ProfileCard component passes a prop called "variant" to determine how it should render. 
  // It can either render a compact version (small avatar + name) or a full version (edit form). 
  // The default variant is "full".
function ProfileCard({ variant = 'full', onProfileSaved }) {
  const [userId, setUserId] = useState(null);

  // profile – what's actually saved in the database (name + avatar)
  const [profile, setProfile] = useState({ full_name: '', avatar_url: '' });
  //formData – what the user is currently typing in the form (separate from profile so unsaved edits don't overwrite the "real" saved data until Save is clicked)
  const [formData, setFormData] = useState({ full_name: '' });
// loading – whether the profile is still being fetched from the database
  const [loading, setLoading] = useState(true);
  // saving – whether the profile is currently being saved to the database
  const [saving, setSaving] = useState(false);
  // uploading – whether an avatar image is currently being uploaded
  const [uploading, setUploading] = useState(false);
  // error – any error messages to display
  const [error, setError] = useState('');

  // Load the current user's profile row once on mount.
  useEffect(() => {
    // Fetch the current user's profile from the database
    const loadProfile = async () => {
      // Get the current session to identify the user
      const {
        data: { session },
      } = await supabase.auth.getSession();
// If there's no session, the user is not logged in, so we stop loading
      if (!session) {
        setLoading(false);
        return;
      }
      // Set the userId state to the current user's ID
      setUserId(session.user.id);
// Fetch the profile data from the 'profiles' table where the id matches the current user's ID
      const { data, error: fetchError } = await supabase
        .from('profiles')
      // Select the full_name and avatar_url columns
        .select('full_name, avatar_url')
        .eq('id', session.user.id)
        //fetch only a single row (since each user should have only one profile)
        .single();

      // PGRST116 = no row found yet (first login) - not a real error.
    
      if (fetchError && fetchError.code !== 'PGRST116') {
        setError('Could not load profile.');
      } 
      // If data is returned, set the profile state and initialize the formData with the fetched full_name
      else if (data) {
        setProfile(data);
        setFormData({ full_name: data.full_name || '' });
      }
      // Set loading to false after the profile has been loaded (or if there was an error)
      setLoading(false);
    };
// Call the loadProfile function to fetch the profile data
    loadProfile();
  
  }, []);

  // Handle changes to the form inputs by updating the formData state
  const handleChange = (event) => {
    // Destructure the name and value from the event target (input field)
    const { name, value } = event.target;
    // Update the formData state with the new value for the corresponding input field
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Uploads the chosen file to the 'avatars' bucket under a per-user
  // folder, then writes the resulting public URL onto the profiles row.
  const handleAvatarUpload = async (event) => {
    // Get the selected file from the input
    const file = event.target.files[0];
    if (!file || !userId) return;

    // Set uploading state to true and clear any previous errors
    setUploading(true);
    setError('');


// Create a unique file path for the avatar using the userId and current timestamp
    const filePath = `${userId}/${Date.now()}-${file.name}`;

    // Upload the file to the 'avatars' bucket in Supabase storage
    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      console.error('Avatar upload failed:', uploadError);
      setError('Failed to upload avatar. Please try again.');
      setUploading(false);
      return;
    }

    // Get the public URL of the uploaded avatar file from Supabase storage
    const { data: publicUrlData } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

// Update the user's profile in the database with the new avatar URL
    const newAvatarUrl = publicUrlData.publicUrl;

    // Upsert the new avatar URL into the 'profiles' table for the current user
    const { error: updateError } = await supabase
      .from('profiles')
      .upsert({ id: userId, avatar_url: newAvatarUrl });

    if (updateError) {
      setError('Avatar uploaded, but saving it failed. Please try again.');
    } // If the upsert was successful, update the profile state with the new avatar URL
    else {
      const nextProfile = { ...profile, avatar_url: newAvatarUrl };
      setProfile(nextProfile);
      if (typeof onProfileSaved === 'function') {
        onProfileSaved(nextProfile);
      }
    }
    setUploading(false);
  };

  const handleSubmit = async (event) => {
    // Prevent the default form submission behavior
    event.preventDefault();
    if (!userId) return;
// Set saving state to true and clear any previous errors
    setSaving(true);
    setError('');

    // Upsert the new full_name into the 'profiles' table for the current user
    const { error: upsertError } = await supabase
      .from('profiles')
      .upsert({ id: userId, full_name: formData.full_name });

    if (upsertError) {
      console.error('Failed saving profile:', upsertError);
      setError('Could not save profile. Please try again.');
    } // If the upsert was successful, update the profile state with the new full_name
    else {
      const nextProfile = { ...profile, full_name: formData.full_name };
      setProfile(nextProfile);
      if (typeof onProfileSaved === 'function') {
        onProfileSaved(nextProfile);
      }
    }
    // Set saving state back to false after the save operation is complete
    setSaving(false);
  };
// Render the component based on the current state and variant
  if (loading) {
    if (variant === 'compact' || variant === 'sidebar') return null;
    return (
      <div className="dashboard-panel max-w-md w-full h-auto">
        <p className="panel-muted">Loading profile...</p>
      </div>
    );
  }

 
  if (variant === 'sidebar') {
    return (
      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-white/80">
          Your Account
        </p>

        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-rose-500/20 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <div className="mb-4 flex items-center gap-3">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-slate-800 flex items-center justify-center ring-1 ring-white/10">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <User className="h-5 w-5 text-slate-300" />
            )}
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 bg-slate-900/50 px-2.5 py-1.5 text-xs font-medium text-indigo-100 hover:border-indigo-400/40 hover:text-white">
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Camera className="h-3.5 w-3.5" />
            )}
            {uploading ? 'Uploading...' : 'Change photo'}
            <input
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              disabled={uploading}
              className="hidden"
            />
          </label>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="sidebar_full_name" className="mb-1 block text-xs font-medium text-white">
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="sidebar_full_name"
                name="full_name"
                type="text"
                value={formData.full_name}
                onChange={handleChange}
                placeholder="Enter your full name"
                className="w-full rounded-lg border border-white/15 bg-slate-900/60 py-2 pl-10 pr-3 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-indigo-600 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div className="flex items-center gap-3 px-2 py-3">
        <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-slate-100 flex items-center justify-center">
          {/* If the user has an avatar URL, display the avatar image; otherwise, display a default user icon */}
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <User className="h-4 w-4 text-slate-400" />
          )}
        </div>
        {/* Display the user's full name or a default text if the full name is not available */}
        <span className="truncate text-sm font-medium text-slate-200">
          {profile.full_name || 'Your Account'}
        </span>
      </div>
    );
  }

  // ---- Full variant: edit form, for Settings ----
  return (
    <div className="dashboard-panel max-w-md w-full h-auto">
      {/* Display the profile heading */}
      <h2 className="panel-title mb-5">Profile</h2>

      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
          {error}
        </p>
      )}

      <div className="mb-5 flex items-center gap-4">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-slate-700/60 flex items-center justify-center ring-1 ring-slate-600/50">
          
          {profile.avatar_url ? (
            <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" />
          ) : (
            <User className="h-6 w-6 text-slate-400" />
          )}
        </div>
{/* Label for the file input to change the avatar photo */}
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-600/50 bg-slate-900/40 px-3 py-2 text-sm font-medium text-slate-300 hover:border-indigo-400/50 hover:text-indigo-300">
          {/* Display a loading spinner if the avatar is being uploaded; otherwise, display a camera icon */}
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Camera className="h-4 w-4" />
          )}{/* Display the button text based on whether the avatar is being uploaded */}
          {uploading ? 'Uploading...' : 'Change photo'}
          {/* Hidden file input for selecting a new avatar image; it triggers the handleAvatarUpload function on change */}
          <input
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
            disabled={uploading}
            className="hidden"
          />
        </label>
      </div>
{/* Form for editing the user's profile information (full name) */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="full_name" className="form-label">
            Full Name
          </label>
          {/* Input for the user's full name */}
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="full_name"
              name="full_name"
              type="text"
              value={formData.full_name}
              onChange={handleChange}
                placeholder="Enter your full name"
              className={inputClasses}
            />
          </div>
        </div>
        
        <button
          type="submit"
          disabled={saving}
          className="btn-primary w-full disabled:opacity-60"
        >
          {/* Display the button text based on whether the profile is being saved */}
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}

export default ProfileCard;

