---
id: applied-cryptography
title: "Applied Cryptography"
group: quality-security
tags: [cryptography, encryption, kms, hsm, key-management, tokenisation, post-quantum]
level: Senior
estimatedMinutes: 75
related: [owasp-threat-modelling, authentication-authorisation, networking-fundamentals, cloud-fundamentals, data-privacy, devsecops]
lastReviewed: 2026-11-30
status: complete
---

## TL;DR

- **Pick the building block (primitive) by the problem.** You need *confidentiality* (only intended readers can read it: encryption), *integrity* (detecting changes: a MAC or a signature), *authenticity that third parties can check* (a signature) or *a fingerprint* (a hash). Most bugs come from using one where another was needed.
- **Use authenticated encryption, and only through a high-level library.** Authenticated encryption both hides data and detects tampering: AES-GCM or ChaCha20-Poly1305, used through libsodium, Google's Tink or a cloud encryption SDK. Never use the ECB mode, never CBC without an integrity check, and never invent your own scheme.
- **A nonce must never repeat with the same key.** A **nonce** is a "number used once" that makes each encryption unique. With AES-GCM, a single repeat can expose data and let an attacker forge messages. Let the library generate nonces, or use a mode that tolerates mistakes.
- **Key management is the hard part, not the algorithm.** Whether encryption actually protects anything depends on how keys are stored, used and controlled: **envelope encryption**, a hierarchy of keys, a **KMS** (key management service) or **HSM** (hardware security module) at the root, tight permissions on who can use each key, rotation, and an audit trail.
- **Build for change.** Label every encrypted value and key with a version, so algorithms and keys can be replaced. Start preparing for **post-quantum** cryptography (algorithms that resist future quantum computers) with an inventory and **hybrid key exchange**, because traffic recorded today could be decrypted later.

## Core Concepts

### Why this matters

Encryption failures rarely come from someone breaking AES. They come from everyday mistakes: a key stored next to the data it protects, the wrong mode, a reused nonce, every service allowed to decrypt everything, or a key deleted by accident so that years of data become unreadable. This topic is about choosing the right tool for each job, and above all about managing keys so the protection is real.

### Words you'll meet in this topic

| Term | Plain meaning |
|---|---|
| Plaintext / ciphertext | **Plaintext** is readable data. **Ciphertext** is its encrypted, unreadable form. |
| Key | A secret value that controls encryption, decryption or signing. Whoever has the key has the power. |
| Symmetric / asymmetric | **Symmetric** cryptography uses one shared key for both directions. **Asymmetric** (public-key) cryptography uses a key pair: a **public key** anyone may have, and a **private key** kept secret. |
| Primitive | A basic cryptographic building block: a hash, a cipher, a signature scheme. |
| Hash | A one-way fingerprint of data. The same input always gives the same output, and it can't be reversed. |
| MAC | Message authentication code: a fingerprint computed with a secret key, so only key holders can produce or check it. |
| Signature | A value made with a private key that anyone with the public key can verify. |
| Nonce / IV | A "number used once" (or **initialisation vector**) that makes two encryptions of the same data produce different ciphertexts. |
| KMS / HSM | A **KMS** is a managed service that stores keys and performs operations with them. An **HSM** is tamper-resistant hardware that does the same. Keys never leave either in readable form. |
| KEK / DEK | A **data encryption key** encrypts data. A **key encryption key** encrypts ("wraps") data keys. |
| Rotation | Replacing a key with a new one on a schedule or after a suspected leak. |
| PCI DSS, PAN | **PCI DSS** is the card industry's security standard. A **PAN** is a primary account number: the long number on a payment card. |

### Primitives and the problems they solve

| Primitive | Examples | Gives you | Doesn't give you |
|---|---|---|---|
| **Hash** | SHA-256, SHA-3, BLAKE2/3 | A fixed-size fingerprint. Anyone can compute it | Secrecy or authenticity: an attacker can change the data *and* recompute the hash |
| **MAC** (message authentication code) | HMAC-SHA-256, Poly1305, KMAC | Integrity and authenticity between parties who share a key | Proof to a third party (anyone with the key could have made it) |
| **Symmetric encryption (AEAD)** | AES-256-GCM, ChaCha20-Poly1305 | Confidentiality *and* integrity with one shared key | A way to share that key |
| **Asymmetric encryption / key agreement** | RSA-OAEP, X25519 (ECDH), ML-KEM | Agreeing on or sending a symmetric key to someone whose public key you know | Speed. It's used to protect keys, not bulk data |
| **Digital signature** | Ed25519, ECDSA P-256, RSA-PSS, ML-DSA | Integrity and authenticity that anyone with the public key can verify (**non-repudiation**: the signer can't later deny it) | Confidentiality |
| **Key derivation function (KDF)** | HKDF; Argon2id, scrypt for passwords | Turning a secret into one or more well-formed keys | Strength the input secret doesn't have (HKDF), or speed (password KDFs are deliberately slow) |
| **Random number generator** | The operating system's **CSPRNG** (cryptographically secure pseudo-random number generator: `crypto.randomBytes`, `/dev/urandom`) | Unpredictable keys, nonces and tokens | Anything if you use `Math.random()` instead, which is predictable |

Real systems combine them. **TLS** (the protocol behind HTTPS) uses key agreement, a KDF, AEAD and signatures. A signed software release uses a hash and a signature.

### Authenticated encryption (AEAD)

**The problem:** plain encryption hides data but doesn't stop someone changing it. An attacker who can't read a ciphertext may still be able to flip bits in it and change what it decrypts to.

**AEAD** (authenticated encryption with associated data) encrypts the plaintext and also computes an **authentication tag**: a short check value covering the ciphertext *and* some **associated data** that stays unencrypted, such as a tenant id, a record id or a header. Decryption fails if any of it was changed.

- **AES-GCM** (the AES cipher in Galois/Counter Mode) is fast wherever the CPU has AES instructions. It uses a 96-bit nonce and a 128-bit tag.
- **ChaCha20-Poly1305** is fast in software everywhere (phones, older CPUs). It also uses a 96-bit nonce. **XChaCha20-Poly1305** uses a 192-bit nonce, so random nonces are safe.
- **AES-GCM-SIV** and **AES-SIV** are *nonce-misuse-resistant*: a repeated nonce only reveals whether two messages were identical.

**Associated data binds ciphertext to its context.** In a multi-tenant system (one system serving many customer organisations, or **tenants**), encrypt each tenant's record with `tenantId|recordId` as associated data. Then an attacker who can write to the database can't move tenant A's ciphertext into tenant B's row: decryption fails.

### Nonces and IVs

A **nonce** (number used once) or **IV** makes encrypting the same plaintext twice produce different ciphertexts. The rules depend on the mode:

- **GCM and ChaCha20-Poly1305:** the nonce must be **unique per key**. It doesn't need to be secret or random. With random 96-bit nonces, guidance from **NIST** (the US National Institute of Standards and Technology) limits one key to about 2³² (4 billion) messages, because beyond that random nonces start to collide. After that, rotate the key, or use a counter or a separate key per message.
- **CBC** (an older mode): the IV must be **unpredictable**, not just unique.
- **ECB has no IV at all.** Identical plaintext blocks give identical ciphertext blocks, which leaks structure. It's never acceptable for data.

### Envelope encryption and key hierarchies

**The problem:** if you encrypt terabytes of data directly with one master key, every encryption needs that key in your application's memory, and changing the key means re-encrypting everything.

**Envelope encryption** solves it with a hierarchy: data is encrypted with a data key, and the data key is encrypted (**wrapped**) with a key that never leaves the KMS.

- **Root key / key-encryption key (KEK):** lives in a KMS or HSM and never leaves it. You can only ask the KMS to wrap and unwrap other keys with it.
- **Data encryption key (DEK):** a random key generated per object, per batch of records or per tenant. It encrypts the data locally, and is stored *wrapped* (encrypted by the KEK) next to the ciphertext.
- **Intermediate keys** (optional): for example one KEK per tenant or per region under the root. They limit the **blast radius** (how much one compromised key exposes) and allow per-tenant revocation or **crypto-shredding** (destroying a key so that everything encrypted under it becomes permanently unreadable).

**Why it works:** bulk encryption happens locally and fast. The KMS only sees small key-wrap calls. Rotating the KEK means re-wrapping DEKs, not re-encrypting terabytes. Access to data needs both the stored ciphertext *and* permission to call unwrap, which is logged.

### KMS and HSM

- **HSM (hardware security module):** tamper-resistant hardware that generates and uses keys without ever exporting them in readable form. HSMs are certified against **FIPS 140-2 or 140-3**, the US government standards for cryptographic modules, usually at level 3.
- **Cloud KMS** (AWS KMS, Azure Key Vault, Google Cloud KMS): a managed service, shared between customers and backed by HSMs. It provides **key policies** (rules on who may use each key and how), integration with **IAM** (the cloud's identity and access management), automatic rotation and audit logs, priced per key and per request.
- **Dedicated or single-tenant HSM** (AWS CloudHSM, Azure Managed HSM, Google Cloud HSM, on-premises): for when you need sole control, specific algorithms, or a regulator or scheme (such as payment PIN processing) that requires it.

### Tokenisation

**Tokenisation** replaces a sensitive value (a card number, a national insurance number) with a random **token** that has no mathematical relationship to it. The real value lives only in a **token vault**. Systems that only hold tokens hold nothing worth stealing. For card data, that can take them out of **PCI DSS scope**: the set of systems that must meet the card industry's security standard and be audited against it.

Encryption is different: ciphertext *can* be reversed by anyone with the key, so encrypted card data generally stays in scope wherever the key can be reached.

### Data in transit, at rest and in use

- **In transit** (moving over a network): TLS 1.3 (covered in Networking Fundamentals), with **mTLS** (mutual TLS, where both sides prove their identity with certificates) between services where identity matters.
- **At rest** (stored): storage-level encryption from the provider (on by default), **customer-managed keys** where control or **separation of duties** matters (no single person or team able to do everything), and **application-level or field-level encryption** for the most sensitive fields, so that database administrators, backups and analytics copies only ever see ciphertext.
- **In use** (being processed): data is normally decrypted in memory to be processed. **Confidential computing** (hardware-isolated **enclaves** whose code can be verified remotely, called **attestation**) and, for narrow cases, **homomorphic encryption** or **multi-party computation** keep it protected during processing. These are covered in the questions below.

### Crypto agility

**Crypto agility** means you can change an algorithm, key size or library without redesigning systems. Algorithms do age: MD5, SHA-1 and RSA-1024 were all once standard. In practice:

- Every ciphertext, signature and wrapped key carries a **version or algorithm identifier**.
- Cryptography sits behind **one internal library or service**, not scattered calls to low-level APIs.
- You keep an **inventory** of where each algorithm and key is used.
- Decryption supports old versions while encryption uses the newest one.

### Worked example: field-level encryption for a customer record

A health-insurance platform must encrypt `diagnosisNotes` so that database administrators, backups and the analytics copy only see ciphertext. Requirements: each ciphertext must be bound to its row, keys must be rotatable, and access must be auditable.

**Design:**
1. A per-tenant **KEK** in the cloud KMS, with a key policy that lets only the claims service's identity call `Decrypt`.
2. A **DEK** generated by the KMS (`GenerateDataKey`) and cached in memory for at most 5 minutes or 10,000 encryptions, whichever comes first. This keeps KMS calls, cost and latency down.
3. **AES-256-GCM** with a random 96-bit nonce and `tenantId|claimId|field|v1` as associated data.
4. A stored format with a version prefix: `v1.<wrappedDekId>.<nonce>.<ciphertext+tag>`, base64url-encoded.

```ts
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';

// dek: a 32-byte key from KMS GenerateDataKey (plaintext copy kept only in memory)
export function encryptField(dek: Buffer, dekId: string, plaintext: string, aad: string): string {
  const nonce = randomBytes(12); // 96 bits, fresh for every encryption
  const cipher = createCipheriv('aes-256-gcm', dek, nonce);
  cipher.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag(); // 16 bytes
  return ['v1', dekId, nonce.toString('base64url'), Buffer.concat([ct, tag]).toString('base64url')].join('.');
}

export function decryptField(dek: Buffer, stored: string, aad: string): string {
  const [version, , nonceB64, body] = stored.split('.');
  if (version !== 'v1') throw new Error(`unsupported ciphertext version ${version}`);
  const buf = Buffer.from(body, 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', dek, Buffer.from(nonceB64, 'base64url'));
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(buf.subarray(buf.length - 16));
  // final() throws if the ciphertext, tag or AAD was changed
  return Buffer.concat([decipher.update(buf.subarray(0, buf.length - 16)), decipher.final()]).toString('utf8');
}
```

**What the numbers show:**
- At 2 million claims a day, encrypting with a fresh DEK per record would mean 2 million KMS calls a day. Caching each DEK for 10,000 uses cuts that to about 200 calls, so cost and latency become negligible.
- 10,000 encryptions per DEK is far below the roughly 2³² random-nonce limit, so nonce collisions aren't a realistic risk.
- Rotating the KEK yearly means re-wrapping the stored DEKs (a few thousand small KMS calls), not re-encrypting the data.
- **In production you'd use the AWS Encryption SDK, Tink or an equivalent** rather than this hand-written format. The code is here to show the moving parts.

## How It Works

### Envelope encryption: writing and reading a protected field

The worked example's design in action: the service encrypts a field locally with a data key from the KMS, then later decrypts it. Every unwrap is logged.

```mermaid
sequenceDiagram
  participant App as Claims service
  participant KMS as Cloud KMS
  participant DB as Database
  participant Log as Audit log
  %% step: The service needs a data key. It asks the KMS to generate one under the tenant's key-encryption key, which never leaves the KMS.
  %% step: The KMS returns two copies of the same data key: one in plaintext, to use now and keep only in memory, and one wrapped by the KEK, to store.
  %% step: The service encrypts the field locally with AES-256-GCM, a fresh 96-bit nonce and the tenant id, record id and field name as associated data. No data goes to the KMS.
  %% step: It stores the versioned ciphertext with the id of the wrapped data key. The database, its backups and any copies only ever see ciphertext.
  %% step: Later, a request needs the field. The service reads the row.
  %% step: The database returns the ciphertext and the wrapped data key.
  %% step: The service asks the KMS to unwrap the data key. The key policy checks that this identity, and only this identity, may decrypt with the tenant's KEK.
  %% step: Every unwrap is written to the audit log: who, which key, when, and the encryption context. That log is how you detect misuse and prove access to an auditor.
  %% step: The KMS returns the plaintext data key, which the service caches briefly in memory.
  %% step: The service decrypts. If the ciphertext, the tag or the associated data changed, for example a row copied from another tenant, decryption fails instead of returning wrong data.
  App->>KMS: GenerateDataKey under the tenant KEK
  KMS-->>App: Plaintext DEK and wrapped DEK
  App->>App: AES-GCM encrypt with nonce and AAD
  App->>DB: Store v1 ciphertext and wrapped DEK id
  App->>DB: Read the row
  DB-->>App: Ciphertext and wrapped DEK
  App->>KMS: Decrypt the wrapped DEK
  KMS->>Log: Record key use with context
  KMS-->>App: Plaintext DEK
  App->>App: Verify tag and decrypt
```

### Choosing a primitive

Start from what you need, and follow the arrow to the tool.

```mermaid
flowchart TD
  Q{"What do you need?"} -->|"Keep data secret"| E["AEAD: AES-GCM or ChaCha20-Poly1305"]
  Q -->|"Detect tampering, shared key"| M["MAC: HMAC-SHA-256"]
  Q -->|"Prove origin to anyone"| S["Signature: Ed25519 or ECDSA P-256"]
  Q -->|"Store a password"| P["Password hash: Argon2id"]
  Q -->|"Derive keys from a key"| K["HKDF"]
  Q -->|"Remove the data from scope"| T["Tokenisation with a vault"]
  E --> KM["Keys: envelope encryption, KMS or HSM root"]
  S --> KM
```

## When to Use / Trade-offs

| Choice | Use when | Avoid when | Trade-off |
|---|---|---|---|
| Provider-managed storage encryption | The default for all storage | It's the *only* control for highly sensitive fields | Zero effort vs no protection from anyone with database access |
| Customer-managed KMS keys | Regulation, separation of duties, the ability to revoke access | You won't operate rotation and key policies properly | Control and audit vs cost, quotas and the risk of locking yourself out |
| Application or field-level encryption | A few highly sensitive fields that admins, backups and analytics shouldn't read | Whole tables you need to query, sort and join | Strong isolation vs lost querying and more key handling in code |
| Dedicated HSM | Payment schemes, sovereign or regulatory sole control, special algorithms | Ordinary application data | Sole control vs high cost and you run the availability |
| Tokenisation | Card numbers, identifiers that many systems pass around but few need to see | Data that must be processed in clear by most consumers | Scope reduction vs a vault that becomes a critical dependency |
| **Deterministic encryption** (the same input always gives the same ciphertext) or **blind indexes** (searchable keyed hashes) | Exact-match lookups on encrypted fields | **Low-cardinality** fields with few possible values (true/false, country), where equal ciphertexts leak the value | Searchability vs leaking which values are equal |
| Confidential computing | Processing data the operator mustn't see, multi-party analytics | Ordinary workloads | Protection in use vs attestation complexity and limited services |

## Common Pitfalls & Anti-patterns

- **Rolling your own crypto** — inventing a scheme, combining primitives by hand, or writing your own padding. Use libsodium, Tink or a cloud encryption SDK, and get anything unusual reviewed by someone who does this for a living.
- **ECB mode or unauthenticated CBC** — ECB leaks patterns. CBC without a MAC allows **padding-oracle attacks**, where an attacker decrypts data by watching how the server reacts to tampered ciphertexts. Use AEAD.
- **Static or repeated nonces** — a hard-coded IV, or a counter that resets on restart. With GCM this exposes plaintext and the authentication key.
- **Hashing where you needed a MAC** — `sha256(secret + message)` is open to **length-extension attacks**, where an attacker appends data and computes a valid hash without knowing the secret. Use HMAC.
- **Encrypting passwords** — passwords should be hashed with a slow, salted password KDF, so that nobody, including you, can recover them.
- **Leaky comparisons** — comparing MACs, tokens or signatures with `===` returns early on the first differing byte, which can leak the value through timing. Use a constant-time comparison.
- **Keys next to the data** — a key in the same database, config file or container image as the ciphertext protects nothing.
- **No version on ciphertext** — without a version or key id you can't rotate keys or change algorithms without a big-bang migration.
- **Over-broad key permissions** — every service can call `Decrypt` on every key, so a single compromised service reads everything. The key policy is your real access control.
- **Trusting the algorithm field** — a **JWT** (JSON Web Token) says which algorithm signed it. The `alg: none` and algorithm-confusion attacks happen when the verifier lets the token choose. Fix the expected algorithm on the server.
- **Deleting a key you still need** — scheduling a KMS key for deletion makes everything under it unreadable, permanently. Use waiting periods, purge protection and alarms.

## Real-world Scenario

**Context:** a payments company stored card numbers (PANs) encrypted with AES-256-CBC in its main PostgreSQL database. The key was in an **environment variable** (a configuration value given to each running process) shared by 14 services. Every one of those services, the database and all its backups were in PCI DSS scope, and the annual assessment took three months.

**Constraints:** no downtime for checkout. Refunds, **chargebacks** (disputed payments reversed through the card network) and recurring billing still needed the real PAN. Fraud analytics needed to match repeat cards.

**Decision:**
- Introduce a **token vault** as a small, separately operated service in its own network segment and cloud account. It holds PANs encrypted with AES-256-GCM, under a key hierarchy whose root is in a dedicated HSM.
- Checkout sends the PAN straight to the vault from a **hosted payment field** (a card input served by the vault, embedded in the page), and every other system receives a **random token**.
- Only the vault talks to the card processor, so refunds and recurring billing send tokens to the vault, which **detokenises** internally.
- Fraud analytics gets a **keyed fingerprint** (HMAC-SHA-256 of the PAN under a separate key) to spot repeat cards without seeing them.
- The migration ran in the background: tokenise each stored PAN, write the token, verify, then **null the old column** and destroy the old key after the last backup holding it expired.

**Outcome:** the systems in PCI scope fell from 14 services and the main database to the vault, the payment page and the processor link. The next assessment took three weeks. Key compromise now means one tightly monitored service, not every service holding an environment variable.

**What they'd do differently:** budget for the vault as a **tier-0** dependency (one everything else relies on, needing the highest availability) from the start, with multi-region failover and a rate limit on detokenisation, and remove the old backups sooner. Encrypted PANs in old backups kept the backup system in scope for a year longer than necessary.

## Interview Questions

### Which cryptographic primitive solves which problem? {#crypto-primitives}

**Level:** Foundation

**Model answer:**
Start from the property you need, not from the algorithm:

| Need | Primitive | Typical choice |
|---|---|---|
| Keep data secret (and detect tampering) | Authenticated symmetric encryption | AES-256-GCM, ChaCha20-Poly1305 |
| Get a key to someone, or agree one | Key agreement / asymmetric encryption | X25519, ML-KEM (hybrid), RSA-OAEP |
| Detect tampering between parties who share a key | MAC | HMAC-SHA-256 |
| Prove who produced something, to anyone | Digital signature | Ed25519, ECDSA P-256, RSA-PSS |
| Fingerprint data, for deduplication or content addressing | Hash | SHA-256, BLAKE3 |
| Store a password | Password hash (slow KDF) | Argon2id, scrypt, bcrypt |
| Turn one secret into several keys | KDF | HKDF |
| Unpredictable values | CSPRNG | The OS generator |

**Combining them:** real protocols combine primitives. TLS uses key agreement, HKDF, AEAD and a signature from the server's certificate. A software release uses a hash of the artefact and a signature over it.

**The rule of thumb:** use these through a vetted high-level library that makes the choice for you (libsodium, Tink, a cloud encryption SDK), not through low-level APIs.

**What the interviewer is looking for:**
Mapping needs (confidentiality, integrity, authenticity, non-repudiation) to primitives, knowing that symmetric and asymmetric cryptography are used together, and a preference for high-level libraries.

**Follow-ups:**
- Why isn't a hash enough to detect tampering?
- Why don't we encrypt large files with RSA?

**Red flags:**
- "Hash it with SHA-256 to make it secure."
- Treating encoding (Base64) as protection.

### What's the difference between a hash, a MAC and a digital signature? {#hash-mac-signature}

**Level:** Foundation

**Model answer:**
All three detect change, but they differ in **who can create the value** and **who can verify it**:

| | Key | Who can create it | Who can verify it | Proves |
|---|---|---|---|---|
| **Hash** (SHA-256) | None | Anyone | Anyone | Only that data matches a fingerprint you already trust |
| **MAC** (HMAC-SHA-256) | One shared secret | Anyone with the key | Anyone with the key | The data came from a key holder and wasn't changed |
| **Signature** (Ed25519) | Private key signs, public key verifies | Only the private-key holder | Anyone with the public key | A specific party produced it (non-repudiation) |

**Examples:**
- A **hash** published on a trusted download page lets you check a file. But if an attacker can change both the file and the page, the hash proves nothing.
- A **MAC** suits webhook payloads between two parties, or tamper-proof cookies inside one system.
- A **signature** suits anything third parties must verify: software releases, JWTs verified by many services, signed documents, payment instructions.

**A common trap:** `sha256(key + message)` isn't a MAC. SHA-256 is vulnerable to length extension, so an attacker can append data and compute a valid value. HMAC is designed to prevent that.

**What the interviewer is looking for:**
The key model for each (none, shared, public/private), non-repudiation only from signatures, and knowing why HMAC exists.

**Follow-ups:**
- When would you choose a MAC over a signature for tokens?
- Why can't a MAC give non-repudiation?

**Red flags:**
- "A hash proves the sender."
- Building a MAC by concatenating a key and hashing.

### What is authenticated encryption, and why isn't plain AES enough? {#authenticated-encryption}

**Level:** Foundation

**Model answer:**
"AES" is a block cipher: it encrypts one 16-byte block. How you use it for longer data is the **mode**, and the mode decides whether it's secure:

- **ECB** encrypts each block on its own, so identical blocks give identical ciphertext and patterns show through. Never use it.
- **CBC or CTR alone** give confidentiality but **no integrity**. An attacker can flip bits in the ciphertext to change the plaintext predictably (CTR), or use error behaviour as a padding oracle to decrypt it (CBC).
- **AEAD modes** (AES-GCM, ChaCha20-Poly1305) produce ciphertext plus an **authentication tag**. Decryption checks the tag first and refuses modified data.

**Associated data** is authenticated but not encrypted. Use it to bind the ciphertext to its context, such as the tenant id, record id or protocol header, so it can't be moved somewhere else.

**In practice:**
- Use AES-256-GCM or ChaCha20-Poly1305, through a library that generates the nonce for you.
- Treat a tag failure as an attack or corruption: fail closed, log it and never return partial plaintext.

**What the interviewer is looking for:**
Understanding that AES is a primitive and the mode matters, why integrity is needed alongside secrecy, and what associated data is for.

**Follow-ups:**
- What happens if you reuse a nonce with GCM?
- When would you choose ChaCha20-Poly1305 over AES-GCM?

**Red flags:**
- "We use AES-256, so it's secure," without knowing the mode.
- Encrypt-then-hope: no integrity check at all.

### Why do systems combine symmetric and asymmetric cryptography? {#hybrid-encryption}

**Level:** Foundation

**Model answer:**
Each solves a different half of the problem:

- **Symmetric** cryptography (AES, ChaCha20) is fast and works on any amount of data, but both sides need the same secret key.
- **Asymmetric** cryptography (X25519, RSA, ML-KEM) solves key distribution, because you only need someone's public key. But it's slow, and it works only on small inputs.

**Hybrid encryption** uses both: asymmetric cryptography agrees on or wraps a random symmetric key, and that key encrypts the data.

**Where you see it:**
- **TLS:** **ephemeral key agreement** (fresh keys for every connection, using ECDHE, now often combined with the post-quantum ML-KEM) produces session keys, then AEAD encrypts the traffic.
- **Envelope encryption:** a KMS key wraps a data key, which encrypts the data. The KMS key is often symmetric, but the pattern is the same: a slow, well-protected key protects a fast one.
- **Encrypted email and files** (PGP, age, or **HPKE**, the standard hybrid public key encryption scheme): a random file key is encrypted to each recipient's public key.

**Forward secrecy:** with ephemeral key agreement, stealing a server's long-term key later doesn't decrypt recorded traffic, because the session keys were never derived from it.

**What the interviewer is looking for:**
Speed vs key distribution, the hybrid pattern in TLS and envelope encryption, and ideally forward secrecy.

**Follow-ups:**
- What is HPKE?
- Why did TLS 1.3 remove RSA key exchange?

**Red flags:**
- Encrypting bulk data directly with RSA.
- Thinking asymmetric is "more secure" and therefore better for everything.

### What's the difference between encoding, hashing, encryption and tokenisation? {#encoding-vs-encryption}

**Level:** Foundation

**Model answer:**

| | Reversible? | Needs a key? | Purpose | Example |
|---|---|---|---|---|
| **Encoding** | Yes, by anyone | No | Representing data in another format | Base64, URL encoding, hex |
| **Hashing** | No (one-way) | No (a MAC adds a key) | Fingerprinting and integrity | SHA-256 |
| **Encryption** | Yes, with the key | Yes | Confidentiality | AES-GCM |
| **Tokenisation** | Only via the token vault | No mathematical link | Removing sensitive data from systems | A card number replaced by a random token |

**Why the difference matters:**
- **Encoding is not security.** A Base64 "obfuscated" password in a config file is a plain-text password.
- **Hashing low-entropy data doesn't hide it.** An unsalted SHA-256 of a phone number or a card number can be reversed by trying every possible value. Use a keyed HMAC or tokenisation instead.
- **Encrypted data is only as safe as its key.** For compliance, encrypted card data is generally still in scope wherever the key can be reached. Tokens without access to the vault aren't.

**What the interviewer is looking for:**
Reversibility and keys as the deciding properties, and the practical consequences: encoding isn't protection, and hashes of small value spaces are guessable.

**Follow-ups:**
- How would you pseudonymise email addresses for analytics?
- Is a hashed card number in PCI scope?

**Red flags:**
- Calling Base64 "encryption".
- Assuming any hash is irreversible regardless of what was hashed.

### What goes wrong when a nonce is reused, and how do you prevent it? {#nonce-misuse}

**Level:** Senior

**Model answer:**
**With AES-GCM or ChaCha20-Poly1305**, encrypting two messages with the same key and nonce is catastrophic:
- These modes work by generating a **keystream** (a pseudo-random sequence) from the key and nonce, and combining it with the data using XOR. Both messages use the same keystream, so XORing the two ciphertexts gives the XOR of the two plaintexts. With any known or guessable plaintext, the other one falls out.
- In GCM, the repeat also lets an attacker recover the **authentication key**, and then **forge** valid ciphertexts under that key.

**How repeats happen in real systems:**
- A hard-coded or zero IV.
- A counter kept in memory that restarts at zero after a deploy, or is shared by several instances.
- A key used by many services or for so many messages that random 96-bit nonces start colliding (the guidance is about 2³² messages per key).
- Restoring a virtual machine snapshot, which repeats the random generator's state in some environments.

**Prevention:**
- **Don't let developers handle nonces.** Use a library or SDK that generates them (Tink, the AWS Encryption SDK, libsodium's secretbox).
- **Short-lived or per-object data keys**, so no key comes near the message limit.
- **XChaCha20-Poly1305** (192-bit nonce), which makes random nonces safe at any realistic volume.
- **Misuse-resistant modes** (AES-GCM-SIV, AES-SIV) where nonce uniqueness is hard to guarantee. A repeat then only reveals that two plaintexts were equal.
- **Signatures have the same problem:** reusing the per-signature random value in ECDSA reveals the private key. Prefer Ed25519, which computes that value from the message instead of choosing it randomly.

**What the interviewer is looking for:**
The specific consequences (plaintext recovery and forgery), the realistic ways nonces repeat, and design-level prevention rather than "be careful".

**Follow-ups:**
- How would you safely use counter nonces across 50 instances?
- Why is AES-GCM-SIV slower, and when is it worth it?

**Red flags:**
- "The nonce must be secret."
- "Reusing it occasionally is fine."

### Design an envelope-encryption key hierarchy for a multi-tenant SaaS product. {#key-hierarchy}

**Level:** Senior

**Model answer:**
**Goals:** limit blast radius, support per-tenant revocation and deletion, keep KMS calls cheap, and make rotation routine.

**The hierarchy:**
1. **Root:** a KMS key (or HSM key) per environment and region. It never leaves the KMS.
2. **Tenant KEK:** one key per tenant, either a KMS key itself (simple, but there are per-key costs and account quotas) or a key wrapped by the root and stored in a key table. For enterprise tenants that ask for it, this is a **customer-managed key in their own account**, called **BYOK** (bring your own key).
3. **DEKs:** generated per object or per batch, used for AES-256-GCM, stored wrapped next to the data, and cached in memory briefly.

**Binding and policy:**
- **Associated data, or the KMS's encryption context** (extra data bound to each KMS call and recorded in its logs), includes the tenant id, so ciphertext can't be decrypted as another tenant's.
- **Key policies** allow each service to use only the operations it needs (encrypt for writers, decrypt for readers) and only from its own identity.
- **Audit**: every unwrap is logged with its encryption context. Alert on unusual volumes or a tenant key being used by an unexpected service.

**What it enables:**
- **Revocation:** disabling a tenant's KEK makes their data unreadable within the cache lifetime.
- **Deletion:** destroying the tenant KEK is **crypto-shredding**, which deletes their data in backups too, as long as no other copy of the key exists.
- **Rotation:** rotate the root and tenant KEKs by re-wrapping DEKs. Re-encrypt data only when a key is suspected compromised.

**Trade-offs:** a KMS key per tenant is the simplest model and gives the clearest audit trail, but at 50,000 tenants the cost and quota limits mean wrapping tenant keys under a smaller number of KMS keys instead.

**What the interviewer is looking for:**
A clear root, KEK and DEK structure, tenant binding through associated data, least-privilege key policies, and the operational benefits: revocation, crypto-shredding and cheap rotation.

**Follow-ups:**
- How does BYOK change your availability risk?
- How would you search encrypted fields across a tenant?

**Red flags:**
- One application key for all tenants, stored in config.
- No plan for what happens when a customer revokes their key.

### When do you use a cloud KMS, and when do you need a dedicated HSM? {#kms-vs-hsm}

**Level:** Senior

**Model answer:**
**A cloud KMS is the right default.** It's backed by FIPS-validated HSMs, integrates with IAM and audit logging, rotates keys automatically, is highly available across zones, and costs very little per key and per request. Keys can't be exported in clear.

**A dedicated or single-tenant HSM is worth its cost when:**
- **A scheme or regulator requires it.** Payment PIN processing, card issuing and some national schemes require specific HSMs, certifications or key ceremonies.
- **You need sole control.** The cloud provider must have no technical path to the keys, for sovereignty or contractual reasons. Options include single-tenant HSM services, an external key manager (hold your own key), or on-premises HSMs.
- **You need algorithms or interfaces the KMS doesn't offer**, such as a specific **PKCS#11** integration (the standard programming interface for HSMs) or a particular signing scheme for a **certificate authority** (an organisation that issues certificates).
- **Very high-volume signing or encryption** where per-request KMS pricing or quotas don't work.

**What the dedicated option costs:**
- You own high availability: clustering, backups of key material, and cross-region replication.
- You run the operations: firmware updates, **key ceremonies** (formal, witnessed procedures for creating or using critical keys) and **quorum authentication** (several administrators must approve sensitive actions).
- Integration is harder and the price is high (thousands per month per HSM, not cents per key).

**A common middle ground:** keep a KMS as the interface, but back critical keys with a single-tenant HSM or external key store, and accept that availability now also depends on that store.

**What the interviewer is looking for:**
KMS as the default for good reasons, concrete triggers for an HSM, and an honest view of the operational burden and the availability risk of hold-your-own-key models.

**Follow-ups:**
- What is a key ceremony, and who should attend?
- What happens to your application if an external key store is unreachable?

**Red flags:**
- "HSMs are more secure, so always use them."
- Not realising the KMS itself is HSM-backed.

### How do you rotate keys, and when do you have to re-encrypt data? {#key-rotation-reencryption}

**Level:** Senior

**Model answer:**
**Separate two kinds of rotation:**

| Kind | What changes | Cost | When |
|---|---|---|---|
| **KEK rotation** | New key material for wrapping. Old versions are kept to unwrap existing DEKs | Small: new DEKs use the new version, and existing DEKs can be re-wrapped lazily or in a batch | On a schedule (yearly is common) and on staff or policy changes |
| **Re-encryption** | Data is decrypted and encrypted again under a new DEK | Large: proportional to the data | Suspected key compromise, an algorithm change, or a **cryptoperiod** limit (the maximum time a key may be used, set by policy) |

**How scheduled rotation works in practice:**
- Cloud KMS rotation creates a **new key version** behind the same key id, so new encryptions use it and old ciphertexts still decrypt. Applications don't change.
- Because each stored ciphertext records its key id and version, you can find what's still on old versions and **re-wrap** DEKs in a background job.

**When a key is compromised:**
1. Create a new key and switch encryption to it immediately.
2. **Re-encrypt** everything under the compromised key, prioritising the most sensitive data. A background job reads, decrypts and writes with a new DEK and version, tracked to completion.
3. **Disable** the old key once nothing depends on it, after a grace period, then destroy it.
4. Remember the copies: backups, exports, caches and logs encrypted under the old key.

**Design so this is boring:** version every ciphertext, keep decryption able to handle old versions, and make the re-encryption job a tested, existing tool, not something written during an incident.

**What the interviewer is looking for:**
The distinction between re-wrapping and re-encrypting, versioned ciphertexts, how KMS rotation keeps old data readable, and a realistic compromise procedure.

**Follow-ups:**
- How do you re-encrypt 40 TB without downtime?
- What's a cryptoperiod, and who sets it?

**Red flags:**
- Rotating by replacing the key in place, so old data can't be decrypted.
- Believing scheduled rotation protects data already encrypted with a leaked key.

### Tokenisation or encryption: how do you choose, and what does it mean for PCI DSS scope? {#tokenisation-vs-encryption}

**Level:** Senior

**Model answer:**
**Encryption** transforms the value with a key, so anyone who gets the key and the ciphertext gets the data. **Tokenisation** replaces the value with a random token and keeps the real value only in a vault, so a token on its own reveals nothing.

**For PCI DSS:**
- A system that stores, processes or transmits card numbers (PANs) is in scope, and so is anything connected to it.
- **Encrypted PANs are generally still cardholder data** for any system that holds or can reach the key. The PCI Security Standards Council's guidance allows encrypted data to be out of scope only for an entity that has no access to the keys.
- **Systems that hold only tokens**, can't detokenise and aren't connected to the vault's environment can be taken out of scope. That's where the savings are: fewer systems to assess, fewer controls to evidence.

**Choosing:**

| Use | When |
|---|---|
| **Tokenisation** | Many systems pass the identifier around but few need the real value (orders, CRM, analytics, support) |
| **Encryption** | The system that does need the value, including the vault itself, and data with no external identifier format |
| **Format-preserving tokens** (tokens shaped like the original, such as 16 digits) | Legacy systems that validate a 16-digit field or show the last four digits |
| **Keyed fingerprints (HMAC)** | Matching the same card across transactions without detokenising |

**Costs of tokenisation:** the vault becomes a tier-0 dependency (availability, latency, disaster recovery), detokenisation must be tightly authorised and rate-limited, and if you use a processor's tokens, switching processors needs a token migration.

**What the interviewer is looking for:**
Reversibility via key vs vault, an accurate view of how scope works, when to use each, and the operational cost of the vault.

**Follow-ups:**
- How would you migrate existing encrypted PANs to tokens without downtime?
- What's the difference between a processor's network token and your own vault token?

**Red flags:**
- "Encrypting the PAN takes the database out of scope."
- Hashing card numbers without a key as a "token".

### What are key derivation functions, and which one should you use where? {#key-derivation}

**Level:** Senior

**Model answer:**
A **KDF** turns input key material into one or more keys of the right length and quality. There are two families, and mixing them up is a common mistake:

**1. KDFs for high-entropy secrets: HKDF (RFC 5869)**
- Input is already strong: a shared secret from a **Diffie-Hellman** key agreement, a master key, or a random seed.
- **Extract** concentrates the **entropy** (the unpredictability) into a pseudo-random key. **Expand** derives as many independent keys as you need, each with its own **info** label.
- Use it to derive **separate keys per purpose** from one master: `HKDF(master, info="tenant-42|encryption")` and `HKDF(master, info="tenant-42|mac")`. It's fast, because it doesn't need to be slow.

**2. Password-based KDFs: Argon2id, scrypt, bcrypt, PBKDF2**
- Input is weak: a human password.
- They're **deliberately slow and memory-hard**, with a per-user **salt** (a random value stored with the hash, so identical passwords hash differently), so each guess costs an attacker real time and memory.
- Use them to **store passwords** (covered in Authentication & Authorisation) and to derive an encryption key from a passphrase, for example for an encrypted export.

**Rules:**
- **Key separation:** never use the same key for two purposes (encryption and MAC, or two tenants). Derive separate keys with different labels.
- Never use a plain hash (SHA-256 of a password) as a key.
- Never use HKDF on a password: it's fast, so it offers no resistance to guessing.

**What the interviewer is looking for:**
The two families and their different jobs, key separation through labelled derivation, and why password KDFs are slow on purpose.

**Follow-ups:**
- How would you choose Argon2id parameters?
- Why does TLS 1.3 use HKDF throughout its key schedule?

**Red flags:**
- Using SHA-256 of a password as an AES key.
- Using one key for encryption and authentication.

### Why must you compare secrets in constant time, and what other side channels matter? {#timing-safe-comparison}

**Level:** Senior

**Model answer:**
A normal comparison (`===`, `memcmp`, `equals`) returns at the **first differing byte**. If an attacker can submit many guesses for a MAC, an API token or a webhook signature, and measure how long each rejection takes, they can learn the value one byte at a time. Network noise makes this harder, not impossible, especially with many samples or from inside the same data centre.

**The fix:** use a constant-time comparison for anything secret:

```ts
import { createHmac, timingSafeEqual } from 'node:crypto';

export function verifyWebhook(body: Buffer, signatureHex: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(body).digest();
  const given = Buffer.from(signatureHex, 'hex');
  // timingSafeEqual throws on different lengths, so check length first
  return given.length === expected.length && timingSafeEqual(given, expected);
}
```

**Other side channels to consider:**
- **Error messages and behaviour:** a different error for "bad padding" and "bad MAC" created the classic padding-oracle attacks. Return one generic failure.
- **Early exits in lookups:** "user not found" returning faster than "wrong password" reveals which accounts exist. Do the same work in both cases.
- **Compression with secrets:** compressing attacker-controlled data together with a secret leaks the secret through the compressed size. If the attacker's guess matches part of the secret, the output gets smaller (the CRIME and BREACH attacks).
- **Shared hardware:** cache-timing attacks between tenants on the same host are a reason to rely on hardware AES and vetted libraries, not your own table-based implementations.

**What the interviewer is looking for:**
Why early-exit comparison leaks, the correct API, and awareness that error messages, sizes and timing all carry information.

**Follow-ups:**
- Does hashing both values before comparing also work?
- How would you test for a timing leak?

**Red flags:**
- "Timing attacks only work in labs, so they don't matter."
- Different error messages for each verification failure.

### How do you query data that's encrypted at the application level? {#searchable-encryption}

**Level:** Senior

**Model answer:**
Application-level encryption with AEAD and random nonces makes equal plaintexts look different, which is exactly what makes it secure, and exactly why the database can't search it. Options, from simplest to most specialised:

| Need | Technique | What it leaks |
|---|---|---|
| Exact-match lookup (find by email) | **Blind index**: store `HMAC(indexKey, normalise(email))` in an indexed column next to the ciphertext | Which rows share a value |
| Exact match, decrypting the stored value directly | **Deterministic encryption** (AES-SIV) | The same: equal values give equal ciphertexts |
| Prefix or partial match | Several blind indexes over chosen fragments (for example the first 3 letters) | Much more: prefixes and frequencies |
| Range queries, sorting | Order-preserving or order-revealing encryption (ciphertexts sort in the same order as the plaintexts) | Order, and often approximate values. Usually not worth it |
| Rich querying | Keep the field in clear inside a tightly controlled store, or use the database's own client-side encryption features | Depends on the product |

**Rules for blind indexes:**
- Use a **separate key** from the encryption key, and a truncated output when you want deliberate collisions (fewer bits make the index less precise but leak less).
- **Don't index low-cardinality fields** (gender, country, true/false): an attacker can count rows per value and infer what each one means.
- Normalise before hashing (case, whitespace), or lookups miss.

**Step back first:** often the answer is to encrypt fewer fields. Encrypt the fields that justify it (diagnoses, national ids, bank details) and protect the rest with storage encryption, access control and auditing.

**What the interviewer is looking for:**
Why encrypted fields can't be searched, blind indexes and deterministic encryption with their equality leak, and the judgement to limit field encryption to what needs it.

**Follow-ups:**
- How do you rotate the blind-index key?
- What does MongoDB Queryable Encryption or SQL Server Always Encrypted give you?

**Red flags:**
- Indexing a hash of the value without a key.
- Proposing order-preserving encryption without mentioning what it leaks.

### What is crypto agility, and how do you build it into an organisation's systems? {#crypto-agility}

**Level:** Architect

**Model answer:**
**Crypto agility** is the ability to replace an algorithm, key size, parameter set or library across your systems in months, not years, without redesigning them. SHA-1, RSA-1024 and TLS 1.0 each took the industry a decade to remove, mostly because nobody knew where they were used.

**The building blocks:**
1. **Inventory (a cryptographic bill of materials):** which algorithms, key lengths, libraries, certificates and protocols each system uses, and for what data. Collect it from code scanning, **dependency manifests** (the files listing a project's libraries), TLS scans, and KMS and certificate inventories, not from surveys.
2. **Self-describing data:** every ciphertext, signature, wrapped key and token carries an **algorithm and version identifier**, so readers know how to process it and old and new can coexist.
3. **Abstraction:** application teams call one internal crypto library or service (`encrypt(context, data)`, `sign(purpose, payload)`) that chooses algorithms centrally. Low-level crypto calls in application code are a review finding.
4. **Policy as configuration:** allowed algorithms, minimum key sizes and TLS settings live in central configuration and platform defaults, so changing them is a rollout, not a code change in 200 repositories.
5. **Migration tooling:** re-encryption and re-signing jobs, dual-signing or dual-verification periods, and tests that decrypt old fixtures with every release.
6. **Ownership:** someone owns cryptographic policy and the inventory, reviews new uses, and reports on old algorithms still in use.

**Protocols need the same:** negotiate algorithms (as TLS does, and as **JOSE** headers do for JWTs), but from a server-side allowlist, never accepting whatever the client offers.

**What the interviewer is looking for:**
Inventory first, versioned data, central abstraction and policy, migration tooling and clear ownership. Also an understanding of why past migrations were slow.

**Follow-ups:**
- How do you find cryptography inside third-party products and appliances?
- What does negotiation add to the attack surface?

**Red flags:**
- "We'll change the algorithm when we need to," with no inventory.
- Making algorithms configurable per request by the client.

### How would you plan a post-quantum cryptography migration? {#post-quantum-migration}

**Level:** Architect

**Model answer:**
**The threat:** a large enough quantum computer would break RSA and **elliptic-curve cryptography** (ECC, the basis of most modern key exchange and signatures) using Shor's algorithm. That covers key exchange, signatures and certificates. Symmetric cryptography and hashes are much less affected (Grover's algorithm only halves their effective strength), so AES-256 and SHA-256 or larger stay fine.

**Why act before such a computer exists:**
- **Harvest now, decrypt later:** traffic recorded today can be decrypted when the computer arrives. Anything that must stay confidential for 10+ years is already exposed.
- **Long-lived trust:** firmware signing keys, root CAs and devices in the field for 15 years must be replaced long before they're broken.

**The standards:** in 2024, NIST published **ML-KEM** (FIPS 203) for key establishment, and **ML-DSA** (FIPS 204) and **SLH-DSA** (FIPS 205) for signatures. NIST's transition guidance proposes **deprecating** (discouraging) today's RSA and elliptic-curve algorithms at the 112-bit security level after 2030, and disallowing them after 2035. Government programmes such as the NSA's CNSA 2.0 set earlier dates for national security systems.

**The plan:**
1. **Inventory and classify** (the crypto-agility work): where RSA and ECC are used, and how long each data flow must stay confidential.
2. **Key exchange first**, because of harvest-now-decrypt-later: enable **hybrid** key exchange (classical X25519 combined with ML-KEM-768) in TLS on your edges, service meshes and VPNs, as libraries and providers support it. Major browsers and CDNs already use it.
3. **Signatures next, prioritised by lifetime:** firmware and code signing, **roots of trust** (the keys everything else is verified against) and long-lived documents first. Web certificates follow when public **CAs** (certificate authorities) and browsers support post-quantum certificates.
4. **Plan for size:** ML-KEM keys and ciphertexts are around 1 KB, and ML-DSA signatures are a few kilobytes. Check packet sizes, constrained devices, HSM support and certificate chain sizes.
5. **Vendors:** add PQ readiness to procurement and ask for roadmaps from HSM, PKI, VPN and SaaS providers.

**Hybrid, not replacement, for now:** combining classical and PQ algorithms keeps you safe if a new algorithm or its implementation turns out to be weak.

**What the interviewer is looking for:**
Which cryptography is affected and which isn't, harvest-now-decrypt-later driving priority, the NIST standards, hybrid key exchange first, and practical impacts on size and vendors.

**Follow-ups:**
- Which of your data has a confidentiality lifetime longer than 10 years?
- Why not wait for PQ certificates before doing anything?

**Red flags:**
- "Quantum breaks AES, so we need to replace everything."
- "It's 20 years away, so it's not our problem."

### How do you protect data while it's being processed? {#encryption-in-use}

**Level:** Architect

**Model answer:**
Encryption at rest and in transit stops at the application: to compute on data, you normally decrypt it in memory, where anyone with control of the host, hypervisor or cloud operator could in principle read it. The options for **data in use**:

| Technique | How it works | Good for | Limits |
|---|---|---|---|
| **Confidential computing** (AMD SEV-SNP, Intel TDX, AWS Nitro Enclaves, confidential VMs and containers) | Hardware encrypts memory and isolates the workload from the host. **Remote attestation** proves which code is running before keys are released to it | Processing regulated data in the cloud, multi-party **data clean rooms** (shared analysis where no party sees the others' raw data), key-release policies | Trust moves to the CPU vendor. A history of **side-channel** attacks (leaks through timing or caches). Attestation and key release need careful design |
| **Homomorphic encryption** | Compute directly on ciphertext | Narrow computations: private aggregates, simple scoring | Orders of magnitude slower. Limited operations |
| **Secure multi-party computation** | Several parties compute a joint result without revealing their inputs | Joint fraud detection across banks, private set intersection | Complex protocols and network-heavy |
| **Minimise instead** | Tokenise, aggregate, or use privacy techniques before processing | Analytics and machine learning on sensitive data | Changes what can be computed |

**The key design point for confidential computing:** tie key release to attestation. The KMS releases the data key only to an enclave whose measured code matches an approved build. Without that link, the enclave adds little.

**Be honest about the threat model:** most breaches come through application flaws and stolen credentials, which these technologies don't stop. Use them when the cloud operator or a co-tenant is a realistic part of the threat model, or when a regulation or a partner requires it.

**What the interviewer is looking for:**
What "in use" means, the main techniques with realistic limits, attestation-bound key release, and judgement about when the threat justifies the cost.

**Follow-ups:**
- How does attestation work end to end?
- Would confidential computing satisfy a regulator worried about foreign access to data?

**Red flags:**
- Presenting homomorphic encryption as practical for general workloads.
- Using enclaves without attestation-based key release.

### Design a signing service for releases and payment instructions across a large organisation. {#signing-service-design}

**Level:** Architect

**Model answer:**
**Requirements:** many teams need to sign artefacts (container images, packages, firmware) and messages (payment instructions to banks, webhooks to partners). Private keys must never be on build agents or laptops. Every signature must be attributable, and keys must be rotatable and revocable.

**Design:**
- **Keys in a KMS or HSM**, one key per purpose and environment (*prod release signing*, *payment instructions to bank X*). Signing happens inside the KMS, so callers send a **digest** and get a signature back.
- **A signing service in front of it** that enforces policy: who may sign what, with which key, and what must be true first. For example, a release must come from a protected branch, have passed CI, and carry **provenance** (a verifiable record of how it was built, following the SLSA framework). A payment file over £1 million needs two approvers.
- **Workload identity** for callers (short-lived **OIDC** identity tokens from the CI system, or the service mesh's identity for services), not long-lived API keys.
- **Transparency and audit:** log every signature with the requester, the artefact's **digest** (its hash), the key version and the policy decision. For software, publishing to a public **transparency log** (Sigstore's Rekor) lets anyone check what was signed.
- **Verification is part of the design:** deploy pipelines and Kubernetes **admission controllers** (checks that run before anything is deployed) verify image signatures and provenance, and partners verify against published public keys or certificates. A signature nobody checks is decoration.

**Key choices:**
- **Algorithms:** Ed25519 or ECDSA P-256 for most uses, RSA-PSS where a partner requires RSA. Plan for ML-DSA on long-lived roots.
- **Hierarchy:** offline root keys (in an HSM, used only in a ceremony) certify online signing keys, so an online key can be revoked and replaced without changing what verifiers trust.
- **Rotation:** publish new keys before switching, overlap verification periods, and keep old public keys for verifying historic artefacts.
- **Keyless signing** (Sigstore, with short-lived certificates bound to a CI identity) removes long-lived key management for open-source-style artefact signing.

**Failure modes:** if the signing service is down, releases are blocked, so it needs high availability and a documented, audited **break-glass** path (an emergency procedure). A compromised CI pipeline can still obtain signatures, which is why the policy checks on provenance matter as much as the key.

**What the interviewer is looking for:**
Keys never leaving the KMS, policy-enforcing signing as a service, workload identity, audit and transparency, enforced verification, an offline root, and the pipeline-compromise risk.

**Follow-ups:**
- How do you handle a compromised signing key for releases already deployed?
- How do partners learn about a key rotation?

**Red flags:**
- Signing keys stored as CI secrets.
- No plan for verification, only for signing.

### An enterprise customer wants to hold their own encryption keys (BYOK) in your SaaS product. How do you design it? {#tenant-byok-design}

**Level:** Architect

**Model answer:**
**Clarify what they actually want.** Usually it's one or more of: the ability to **revoke** your access to their data (the "kill switch"), **audit** of every use of their key, **separation of duties** from your staff, and a regulatory or contractual tick box.

**Design:**
- The customer creates a key in **their own** cloud KMS account (or an external key manager) and grants your service's identity permission to wrap and unwrap with it, using a key policy they control. Some products support only one provider at first. Be explicit about that.
- Their key is the **tenant KEK** in your key hierarchy. It wraps the tenant's DEKs, and your data plane caches unwrapped DEKs briefly.
- **Encryption context** includes the tenant id, so their KMS audit log shows every use, with your request ids.

**Decisions to make explicit:**
- **What's covered:** primary data, search indexes, caches, queues, backups, logs and analytics copies. Anything outside the key hierarchy (a search cluster with its own storage encryption, for example) is a gap you must document or close.
- **Revocation behaviour:** when they disable the key, how quickly does access stop? This is bounded by your DEK cache lifetime (say 5 minutes). What do users see? What happens to background jobs and backups?
- **Availability:** their KMS is now in your critical path. If it's throttled, misconfigured or deleted, their tenant goes down. Use cache lifetimes, retries, clear error states and runbooks, and agree in the contract that a customer-caused outage isn't your SLA breach.
- **Accidental deletion:** if the customer destroys their key, the data is gone permanently (crypto-shredding). Make sure they understand this and use deletion waiting periods.
- **Operations:** your support staff can't read the tenant's data during an investigation without the key. Design support tooling around that.

**Pricing and effort:** it's a premium enterprise feature with real engineering cost: per-tenant key paths, monitoring of customer key health, and testing of the revoked state.

**What the interviewer is looking for:**
Understanding the customer's real goal, the tenant KEK in a hierarchy, complete coverage of data copies, explicit revocation and availability behaviour, and the deletion risk.

**Follow-ups:**
- How do you test the revoked-key path regularly?
- How does BYOK differ from **hold-your-own-key** (HYOK, where the key stays in the customer's own system and your service calls out to it)?

**Red flags:**
- Encrypting only the primary database and calling it BYOK.
- Not discussing what happens when the customer's key is unavailable.

### You inherit a codebase using AES-ECB with a key in config, MD5 checksums and homemade token signing. How do you fix it? {#crypto-remediation}

**Level:** Architect

**Model answer:**
**First, assess and contain:**
1. **Inventory** every use: grep for crypto APIs, keys in config and secrets stores, data stores holding ciphertext, and tokens in circulation. Classify by data sensitivity and exposure.
2. **Treat the config key as exposed.** It's been in repositories, images and environment dumps. Assume anyone with that access could decrypt everything.
3. **Fix exploitable issues first:** homemade token signing is often directly forgeable (for example a hash of secret plus payload, or a signature check that accepts a missing signature), which makes it an authentication bypass. That outranks the at-rest problems.

**Then replace, in a controlled migration:**
- **Token signing:** move to a standard format (JWT, or **PASETO**, a simpler alternative, through a vetted library with a fixed algorithm, or HMAC-SHA-256 for internal tokens), with keys in a KMS or vault and short expiry. Accept both old and new tokens briefly, then reject the old ones.
- **Encryption at rest:** introduce a versioned AEAD format (AES-256-GCM through an encryption SDK) with envelope encryption under a KMS key. **Read old, write new:** decrypt `v0` (ECB) when reading and write `v1`, plus a background job that re-encrypts everything else. Track progress until no `v0` remains, then **destroy the old key**.
- **MD5 checksums:** decide what they're for. Accidental corruption detection only? Replace with SHA-256 for hygiene. Tamper detection? A hash was never enough, so you need an HMAC or a signature.

**Prevent recurrence:**
- One internal crypto library with safe defaults, and a review rule against low-level crypto APIs in application code.
- **Static analysis** rules (automated code scanning with Semgrep or CodeQL) for ECB, MD5 and SHA-1 in security contexts, and for hard-coded keys.
- Secret scanning, and keys only in a KMS or vault.

**Communicate the risk:** explain to leadership that data protected by the old key should be treated as potentially exposed, and involve legal or privacy if it includes personal data.

**What the interviewer is looking for:**
Prioritising by exploitability, treating the old key as compromised, a versioned read-old-write-new migration, purpose-driven replacement of MD5, and controls that stop it happening again.

**Follow-ups:**
- How do you re-encrypt data in a system that can't stop for a migration?
- When is MD5 still acceptable?

**Red flags:**
- Swapping ECB for CBC and calling it done.
- Leaving the old key around "just in case".

### A KMS key protecting production data may be compromised, or was scheduled for deletion by mistake. What do you do? {#key-compromise-response}

**Level:** Architect

**Model answer:**
These are two different incidents, with opposite instincts: compromise means *stop using the key*, and accidental deletion means *keep the key alive*.

**Accidental deletion scheduled:**
1. **Cancel the deletion** during the waiting period (AWS KMS allows 7–30 days, Azure Key Vault uses soft delete with purge protection, Google Cloud KMS destroys key versions after a scheduled period). This is why the waiting period should never be set to the minimum for production keys.
2. Find out how it happened. Usually it's an over-broad IAM role or an infrastructure-as-code change that removed the key resource.
3. **Prevent it:** deny `ScheduleKeyDeletion` (or the equivalent) to everyone but a break-glass role, alert on any deletion or disable event, protect the key in infrastructure code (Terraform's `prevent_destroy`), and turn on **purge protection** (which blocks permanent deletion until the waiting period ends).

**Suspected compromise** (an over-permissive policy was exploited, a leaked credential could call decrypt, or key material from an export or BYOK import leaked):
1. **Contain:** tighten the key policy, revoke the compromised identities and review the **audit log** for every decrypt call in the exposure window. Usage is what tells you whether data was actually exposed.
2. **Create a new key** and point all new encryption at it.
3. **Re-encrypt** under the new key. If only the ability to *call* decrypt was abused, and KMS key material never left the HSM, re-wrapping DEKs may be enough. If key material or DEKs themselves were exposed, you must re-encrypt the data with new DEKs.
4. **Disable the old key** when nothing depends on it, keep it disabled through a grace period, and destroy it at the end.
5. **Notify:** data protection or regulatory obligations apply if personal or card data may have been read.

**The lesson for design:** audit logs, versioned ciphertexts and a tested re-encryption job turn this from a crisis into a runbook.

**What the interviewer is looking for:**
Distinguishing deletion from compromise, deletion waiting periods and preventive controls, using audit logs to scope exposure, and knowing when re-wrapping is enough and when full re-encryption is needed.

**Follow-ups:**
- How would you prove to an auditor which records were exposed?
- How would you run a game day for this?

**Red flags:**
- Deleting the possibly compromised key immediately, making all data unreadable.
- No idea how to tell which data was accessed.

## Cheat Sheet

### Primitives
- **Hash vs MAC vs signature** — no key, anyone can make it; shared key, key holders only; private key signs, anyone verifies.
- **AEAD** — AES-256-GCM or ChaCha20-Poly1305: confidentiality plus integrity, with associated data bound in.
- **Associated data** — authenticated but not encrypted; bind ciphertext to tenant, record and field.
- **Nonce rule** — unique per key for GCM and ChaCha20; about 2³² random 96-bit nonces per key at most.
- **HKDF vs Argon2id** — HKDF derives keys from strong secrets fast; Argon2id stretches weak passwords slowly.
- **Hybrid encryption** — asymmetric agrees or wraps a key, symmetric encrypts the data.

### Keys and architecture
- **Envelope encryption** — DEK encrypts data locally, KEK in the KMS wraps the DEK, store the wrapped DEK with the data.
- **KMS vs HSM** — KMS (HSM-backed, managed) by default; dedicated HSM for schemes, sole control or special algorithms.
- **Re-wrap vs re-encrypt** — scheduled KEK rotation re-wraps DEKs; compromise of key material needs re-encryption.
- **Tokenisation** — random token, real value only in the vault; token-only systems can leave PCI scope.
- **Blind index** — HMAC of the normalised value under a separate key; leaks equality, avoid low-cardinality fields.
- **Crypto agility** — inventory, versioned ciphertexts, one crypto library, central policy, migration jobs.
- **Post-quantum** — ML-KEM (FIPS 203), ML-DSA (FIPS 204), SLH-DSA (FIPS 205); hybrid key exchange first.

### Revisit
- **Nonce reuse in GCM** — reveals the XOR of plaintexts and the authentication key, so attackers can forge messages.
- **Encrypted PAN in scope?** — generally yes wherever the key can be reached; tokens without vault access can be out of scope.
- **Constant-time comparison** — compare MACs and tokens with `timingSafeEqual`, after checking lengths.
- **BYOK revocation** — access stops within the DEK cache lifetime; every data copy must be under the tenant key.
- **Signing service** — keys stay in the KMS, policy checks provenance, every signature logged, verification enforced.
- **Key deletion vs compromise** — deletion: cancel and lock down; compromise: contain, new key, re-encrypt, then disable.
- **Harvest now, decrypt later** — recorded traffic breaks when quantum arrives, so long-lived secrets need PQ key exchange now.

## Further Reading

- [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html) — practical guidance on algorithms, modes, key management and storage.
- [NIST SP 800-57 Part 1: Recommendation for Key Management](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final) — key types, cryptoperiods and lifecycle, the reference most policies are based on.
- [NIST SP 800-38D: Galois/Counter Mode](https://csrc.nist.gov/pubs/sp/800/38/d/final) — the GCM specification, including the nonce requirements.
- [RFC 8439: ChaCha20 and Poly1305](https://www.rfc-editor.org/rfc/rfc8439) — the AEAD used in TLS and many mobile apps.
- [NIST FIPS 203: ML-KEM](https://csrc.nist.gov/pubs/fips/203/final) — the post-quantum key-encapsulation standard.
- [NIST IR 8547: Transition to Post-Quantum Cryptography Standards](https://csrc.nist.gov/pubs/ir/8547/ipd) — the proposed deprecation timeline for RSA and elliptic-curve algorithms.
- [Google Tink](https://developers.google.com/tink) — a high-level crypto library designed to be hard to misuse, with key rotation built in.
- [AWS Encryption SDK](https://docs.aws.amazon.com/encryption-sdk/latest/developer-guide/introduction.html) — envelope encryption, data-key caching and a versioned message format, ready made.
- [Latacora: Cryptographic Right Answers](https://www.latacora.com/blog/2018/04/03/cryptographic-right-answers/) — opinionated, practical answers to "which algorithm should I use?".
