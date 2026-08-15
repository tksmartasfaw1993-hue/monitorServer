const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// ፎቶዎቹ የሚቀመጡበት ዋና ማህደር (uploads)
const rootUploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(rootUploadDir)) {
    fs.mkdirSync(rootUploadDir);
}

// ፎቶዎችን በኮምፒውተር/ሰራተኛ ስም ማህደር ውስጥ የማስቀመጫ ቅንብር
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const pcName = req.headers['x-pc-name'] || 'Unknown_PC';
        const pcDir = path.join(rootUploadDir, pcName);
        
        if (!fs.existsSync(pcDir)) {
            fs.mkdirSync(pcDir, { recursive: true });
        }
        cb(null, pcDir);
    },
    filename: (req, file, cb) => {
        cb(null, file.originalname);
    }
});
const upload = multer({ storage: storage });

// መነሻ የዌብሳይት ማሳያ ገጽ
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// ከሰራተኛው ኮምፒውተር የሚላክ ፎቶ መቀበያ መስመር (API)
app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('ምንም ፎቶ አልተላከም!');
    }
    const pcName = req.headers['x-pc-name'] || 'Unknown_PC';
    console.log(`ፎቶ ከተጠቃሚው [${pcName}] ደርሷል፦ ${req.file.originalname}`);
    res.status(200).send('ፎቶው ተቀምጧል!');
});

// የሁሉንም ፒሲዎች ማህደሮች እና ፎቶዎች ለዳሽቦርዱ ማቅረቢያ
app.get('/photos', (req, res) => {
    if (!fs.existsSync(rootUploadDir)) {
        return res.json([]);
    }

    const pcFolders = fs.readdirSync(rootUploadDir);
    const result = [];

    pcFolders.forEach(pc => {
        const pcPath = path.join(rootUploadDir, pc);
        if (fs.statSync(pcPath).isDirectory()) {
            const photos = fs.readdirSync(pcPath).reverse();
            photos.forEach(photo => {
                result.push({
                    pcName: pc,
                    url: `/view/${pc}/${photo}`
                });
            });
        }
    });

    res.json(result);
});

// ፎቶዎችን በቀጥታ በሊንክ ለማየት የሚያስችል ማስተካከያ
app.use('/view', express.static(rootUploadDir));

app.listen(PORT, '0.0.0.0', () => {
    console.log(`ሰርቨሩ በፖርት ${PORT} ላይ በሰላም ስራ ጀምሯል...`);
});
