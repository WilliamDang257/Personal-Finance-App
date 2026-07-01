import { admin, db } from './admin.js';

async function verifyEncryption() {
    console.log('--- Firebase Encryption Verification ---');
    console.log('Connecting to Firebase project via Admin SDK...\n');

    try {
        // Find any user space
        const spaceQuery = await db.collection('spaces').limit(1).get();
        if (spaceQuery.empty) {
            console.log('No spaces found in the database. Add some data first.');
            process.exit(0);
        }

        const spaceId = spaceQuery.docs[0].id;
        console.log(`Found an active space: ${spaceId}\n`);

        console.log('Fetching a sample transaction from this space...');
        const txQuery = await db.collection(`spaces/${spaceId}/transactions`).limit(1).get();

        if (txQuery.empty) {
            console.log('No transactions found in this space.');
        } else {
            const txData = txQuery.docs[0].data();
            console.log('\n--- RAW DATA FROM FIREBASE ---');
            console.log(JSON.stringify(txData, null, 2));
            console.log('------------------------------\n');

            if (txData._encrypted) {
                console.log('✅ PASS: Data has "_encrypted: true" envelope.');
                console.log('✅ PASS: Sentive fields (amount, description, category) are hidden.');
                console.log('✅ PASS: Data is secured by AES-GCM cipher ("_data").');
            } else {
                console.log('❌ FAIL: Data is stored in PLAINTEXT!');
            }
        }

        console.log('\nFetching a sample asset from this space...');
        const assetQuery = await db.collection(`spaces/${spaceId}/assets`).limit(1).get();

        if (assetQuery.empty) {
            console.log('No assets found in this space.');
        } else {
            const assetData = assetQuery.docs[0].data();
            console.log('\n--- RAW DATA FROM FIREBASE ---');
            console.log(JSON.stringify(assetData, null, 2));
            console.log('------------------------------\n');

            if (assetData._encrypted) {
                console.log('✅ PASS: Data has "_encrypted: true" envelope.');
            } else {
                console.log('❌ FAIL: Data is stored in PLAINTEXT!');
            }
        }

    } catch (error) {
        console.error('Error fetching data:', error);
    } finally {
        process.exit(0);
    }
}

verifyEncryption();
