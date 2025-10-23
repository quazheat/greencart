GreenCart - TZ Patch
====================

This archive contains PHP backend examples, SQL schema, frontend glue, and utilities to bring your project in line with the provided specification (TZ).

Files included:
- config.php
- auth/login.php
- auth/logout.php
- admin/create_user.php
- api/products.php
- export/export_csv.php
- public/login.php
- public/index.php
- public/app.api.js
- migrations/schema.sql
- migrate_import.php
- README.md (this file)

Instructions:
1. Extract into your web root or project folder (for example /var/www/greencart/).
2. Edit config.php database credentials.
3. Run migrations: mysql -u root -p greencart < migrations/schema.sql
4. Create an admin user manually or via admin/create_user.php after login as admin.
5. Place public/ as your document root or adapt paths.

Note: These are example files and should be audited and adjusted to your production security needs before deployment.
