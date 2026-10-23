# Development Environment Versions

## 1. Required Tool Versions

| Tool        | Version                                    |
| ----------- | ------------------------------------------ |
| Laragon     | Full 6.0 (220916)                          |
| PHP         | 8.2.35 (Thread Safe, x64, VS16) Changed!!! |
| MySQL       | 8.0.30                                     |
| Apache      | 2.4.54                                     |
| Composer    | 2.8.8                                      |
| Node.js     | 24.22.0                                    |
| npm         | 11.3.0                                     |
| Git         | 2.44.0                                     |
| Laravel     | 12.40.0                                    |
| Code Editor | Visual Studio Code                         |

## 2. Important Environment Configuration Notes

1. **Verify the PHP version:** Run `php -v` in the terminal. It must display PHP 8.2.x.
2. **Verify the MySQL version:** Run `mysql --version`. It must display MySQL 8.0.30.
3. **Resolve XAMPP PHP conflicts:** If XAMPP is installed, its PHP directory may appear before Laragon's PHP directory in the system `PATH`. Remove or reorder the conflicting XAMPP PHP path to ensure the correct PHP version is used.
4. **Use the correct Node.js version:** Laragon includes Node.js 18, which must not be used for this project. Install and use Node.js 24.22.0, and verify it by running `node -v`.
5. **Verify npm:** Run `npm -v` and confirm that it displays version 11.3.0.
6. **Restart applications after changing environment variables:** Close all terminal windows and Visual Studio Code, then reopen them so the updated environment variables take effect.
7. **Verify the active executable paths:** Run `where php`, `where node`, and `where npm` to confirm that the expected installations are being used.

## 3. Verification Commands

Run the following commands in a new terminal:

```bash
php -v
mysql --version
composer --version
node -v
npm -v
git --version
where php
where node
where npm
```
