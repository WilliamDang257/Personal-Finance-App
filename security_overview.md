# Data Security Process: End-to-End Encryption (E2EE)

## 1. Setup (PIN Creation)
- **Action**: You set a 6-digit PIN.
- **Process**:
  1.  A random **Salt** (16 bytes) is generated.
  2.  Your PIN + Salt are combined and hashed to create a **Encryption Key**.
  3.  We store the Salt and a Verification Hash (not the PIN itself) on your device.

## 2. Unlocking (Session Start)
- **Action**: You launch the app and enter your PIN.
- **Process**:
  1.  The app re-derives the **Encryption Key**.
  2.  This key is held in RAM (Temporary Memory) only.
  3.  **Result**: The app is "Unlocked".

## 3. Data Saving (Encryption)
- **Condition**: Security is Enabled AND App is Unlocked.
- **Process**:
  1.  Before saving any transaction/asset/budget, the app generates a random **IV** (Initialization Vector).
  2.  It uses **AES-GCM** to encrypt the data with your Session Key.
  3.  The result is a meaningless blob of text (Ciphertext).
  4.  This encrypted blob is written to disk (Local Storage) or Cloud (Firestore).
- **Safety Check**: If the app is Locked (no key in RAM), it REFUSES to save data to prevent overwriting your encrypted data with unencrypted placeholder text.

## 4. Data Loading (Decryption)
- **Condition**: App is Unlocked.
- **Process**:
  1.  The app reads the encrypted blob from storage.
  2.  It uses the Session Key to decrypt it.
  3.  You see your original data.
- **Locked State**: If you haven't entered your PIN, the app cannot decrypt the data. You will see "🔒 Encrypted" or blank fields.

## Summary
- **Where is the key?** Only in your head (PIN) and temporarily in RAM.
- **Can we see your data?** No. Without the PIN, the data is random noise.
- **Can Google see your data?** No. Data is encrypted *before* it leaves your device.

---

## FAQ: Why do I need a PIN? (Comparison with other apps)

You asked: *"In many apps, user don't have to create key, still their data is encrypted. How?"*

There are two main types of encryption. Most apps use Type A. We use Type B.

### Type A: Encryption at Rest (Managed by Provider)
*   **How it works**: The App Developer (or Cloud Provider like Google/AWS) creates the key for you. They keep the key on their servers.
*   **Experience**: Seamless. You just log in.
*   **Security**: Protects against hackers stealing the physical hard drives.
*   **Privacy**: **Low**. The Provider *has the key*, so they (or anyone who subpoenas them) can read your data.

### Type B: End-to-End Encryption (E2EE) - *What we use*
*   **How it works**: **YOU** create the key (derived from your PIN). The key never leaves your device.
*   **Experience**: You must enter a PIN to "unlock" the key.
*   **Security**: Maximum.
*   **Privacy**: **Absolute**. Even the database administrator cannot read your data because they don't know your PIN.

---

## Technical Challenges & Trade-offs

You asked: *"Is there any challenge regarding data calculation and filtering from client-side?"*

**Yes, specifically regarding Server-Side Filtering.**

### 1. The Challenge: "Blind" Server
Because the server (Google Firestore) only sees encrypted blobs (e.g., `x8z7...a9b`), it **CANNOT** understand the values inside.
*   **Impossible**: "Give me all transactions where `amount > 1000`". (The server sees `amount: "x8z7..."`).
*   **Impossible**: "Give me all transactions with `category == 'Food'`".

### 2. The Solution: Client-Side Processing
To make the app work, we must change how we fetch data:
*   **Step 1 (Download)**: We download **ALL** encrypted records for the user (or a large batch based on date, if date is unencrypted).
*   **Step 2 (Decrypt)**: The browser decrypts them locally using your PIN.
*   **Step 3 (Filter/Calc)**: We calculate totals and filter by category **in your browser**.

### 3. Impact on Performance
*   **Small Data ( < 10,000 items)**: No noticeable difference. Modern phones are very fast at decrypting.
*   **Large Data ( > 100,000 items)**: Initial syncing might be slower because we can't ask the server to "just give me the top 10". We might need to download more data than usual to perform accurate calculations.

**Verdict**: for a Personal Finance App (where users rarely have millions of transactions), the **Privacy benefits of E2EE** far outweigh the minor performance cost of client-side filtering.
