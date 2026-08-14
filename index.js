const express = require('express');
const multer = require('multer');
const cors = require('cors');
const { S3Client, PutObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// 1. የ Backblaze B2 / Amazon S3 ክላውድ ማገናኛ ቅንብር
const s3 = new S3Client({
    endpoint: "https://backblaze.com", // የእርስዎን የB2 Bucket Endpoint እዚህ ይተኩ
    region: "us-east-005",
    credentials: {
        accessKeyId: "የእርስዎ_KEY_ID",
        secretAccessKey: "የእርስዎ_APPLICATION_KEY"
    }
});

const BUCKET_NAME = "የእርስዎ_BUCKET_NAME";

// ፎቶውን ለጊዜው በኮምፒውተሩ ራም (RAM Memory) ውስጥ ብቻ ተቀብሎ ወደ ክላውድ ለመጫን ማዘጋጀት
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// 2. ከ C# ሶፍትዌር የሚላከውን ፎቶ በኢንተርኔት ተቀብሎ ክላውድ ላይ መጫኛ መስመር (API)
app.post('/upload', upload.single('file'), async (req, res) => {
    if (!req.file) {
        return res.status(400).send('ምንም ፎቶ አልተላከም!');
    }

    try {
        const fileName = req.file.originalname;

        // ፎቶውን በቀጥታ ወደ ክላውድ ሰርቨር መላክ
        const command = new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: fileName,
            Body: req.file.buffer,
            ContentType: req.file.mimetype
        });

        await s3.send(command);
        console.log(`አዲስ ፎቶ በኢንተርኔት ደርሶ ክላውድ ላይ ተጭኗል፦ ${fileName}`);
        res.status(200).send('ፎቶው በተሳካ ሁኔታ ክላውድ ላይ አርፏል!');
    } catch (error) {
        console.error('ወደ ክላውድ መጫን አልተቻለም፦', error);
        res.status(500).send('የሰርቨር ስህተት አጋጥሟል');
    }
});

// 3. እርስዎ ከስልክዎ ሆነው ፎቶዎቹን የሚያዩበት መስመር (Dashboard API)
app.get('/photos', async (req, res) => {
    try {
        const command = new ListObjectsV2Command({
            Bucket: BUCKET_NAME,
            MaxKeys: 50 // የመጨረሻዎቹን 50 ፎቶዎች ብቻ ማምጣት
        });

        const data = await s3.send(command);
        
        if (!data.Contents) {
            return res.json([]);
        }

        // ፋይሎቹን አዲስ የገቡት መጀመሪያ እንዲታዩ በቅደም ተከተል ማደራጀት
        const filesList = data.Contents
            .sort((a, b) => b.LastModified - a.LastModified)
            .map(file => ({
                filename: file.Key,
                // የፎቶው ቀጥታ መመልከቻ የሊንክ አድራሻ
                url: `https://backblazeb2.com{BUCKET_NAME}/${file.Key}`
            }));

        res.json(filesList);
    } catch (error) {
        console.error('ፋይሎችን ከክላውድ ማንበብ አልተቻለም፦', error);
        res.status(500).send('ማንበብ አልተቻለም');
    }
});

app.listen(PORT, () => {
    console.log(`ሰርቨሩ በፖርት ${PORT} ላይ በሰላም ስራ ጀምሯል...`);
});
