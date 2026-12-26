const GENDERS = ['MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY'];
const MIN_PASSWORD_LENGTH = 8;

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ? null
    : 'Enter a valid email address';
}

function validatePassword(password) {
  return String(password).length >= MIN_PASSWORD_LENGTH
    ? null
    : `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
}

function isPastDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  // The round trip rejects dates such as 2001-02-30 that JS would roll over.
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    date.getTime() <= Date.now()
  );
}

// Returns { profile } with blank optional fields stored as null, or { error }.
function validateProfile(input) {
  const clean = (value) => String(value ?? '').trim() || null;
  const profile = {
    name: clean(input.name),
    phone_number: clean(input.phone_number),
    gender: clean(input.gender),
    date_of_birth: clean(input.date_of_birth),
  };

  if (!profile.name) return { error: 'Name is required' };
  if (profile.name.length > 60) {
    return { error: 'Name must be 60 characters or fewer' };
  }
  if (profile.phone_number && !/^\+?[0-9]{10,15}$/.test(profile.phone_number)) {
    return { error: 'Enter a valid phone number (10 to 15 digits)' };
  }
  if (profile.gender && !GENDERS.includes(profile.gender)) {
    return { error: 'Choose a valid gender option' };
  }
  if (profile.date_of_birth && !isPastDate(profile.date_of_birth)) {
    return { error: 'Enter a valid date of birth' };
  }
  return { profile };
}

module.exports = { validateEmail, validatePassword, validateProfile };
