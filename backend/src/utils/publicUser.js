// The only user fields we ever send to a client. Never includes passwordHash.
const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
};

module.exports = { PUBLIC_USER_SELECT };
