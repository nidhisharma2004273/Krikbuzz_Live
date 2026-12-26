import React from 'react';

export const inputClass =
  'w-full bg-raised border border-white/15 rounded-xl px-3.5 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent [color-scheme:dark]';

export const GENDERS = [
  ['MALE', 'Male'],
  ['FEMALE', 'Female'],
  ['OTHER', 'Other'],
  ['PREFER_NOT_TO_SAY', 'Prefer not to say'],
];

export function Field({ label, children }) {
  return (
    <label className="block text-xs text-slate-300">
      <span className="block mb-1.5">{label}</span>
      {children}
    </label>
  );
}

// Optional profile details, shared by registration and the profile page.
export default function ProfileFields({ values, onChange }) {
  const bind = (key) => ({
    value: values[key],
    onChange: (e) => onChange(key, e.target.value),
    className: inputClass,
  });
  return (
    <>
      <Field label="Phone number (optional)">
        <input
          type="tel"
          autoComplete="tel"
          placeholder="+919876543210"
          pattern="\+?[0-9]{10,15}"
          title="10 to 15 digits, with an optional + at the start"
          {...bind('phone_number')}
        />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Gender (optional)">
          <select {...bind('gender')}>
            <option value="">Select</option>
            {GENDERS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Date of birth (optional)">
          <input
            type="date"
            autoComplete="bday"
            max={new Date().toISOString().slice(0, 10)}
            {...bind('date_of_birth')}
          />
        </Field>
      </div>
      <Field label="Profile image (optional)">
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) {
              onChange('profile_image', '');
              return;
            }
            const reader = new FileReader();
            reader.onload = () => onChange('profile_image', reader.result || '');
            reader.readAsDataURL(file);
          }}
          className={inputClass}
        />
      </Field>
    </>
  );
}
