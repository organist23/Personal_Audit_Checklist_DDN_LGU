# All data lives in SQLite on one shared phone, with no server

HR uses one shared Android phone, and the user asked for built-in local storage. So the app stores everything in an on-device SQLite database and has no server, sync, or backup. Because of this, Forgot Password uses a Recovery Code or a reset by another Admin instead of email, data on a second phone never merges, and losing or resetting the phone loses the data.

**Considered Options:** a cloud backend (Firebase or Supabase) with sync and email reset was rejected: the request said local storage, and one phone serves the whole HR office.
