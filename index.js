const express = require('express');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// 💡 FIX: Serverless environments like Vercel ONLY allow writing to the os temporary folder
const rootUploadDir = '/tmp'; 

// Configure multer to safely store files in memory or the temporary location
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const pcName = req.headers['x-pc-name'] || 'Unknown_PC';
        const pcDir = path.join(rootUploadDir, pcName);
        
        // Safely check and create subfolders dynamically inside temp space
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

// Serve the dashboard
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// Endpoint to handle incoming screenshots from C# agent
app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).send('No file received.');
    }
    const pcName = req.headers['x-pc-name'] || 'Unknown_PC';
    console.log(`Received image from [${pcName}]: ${req.file.originalname}`);
    res.status(200).send('File uploaded successfully.');
});

// API endpoint providing file indexing paths for dashboard consumption
app.get('/photos', (req, res) => {
    if (!fs.existsSync(rootUploadDir)) {
        return res.json([]);
    }

    try {
        const pcFolders = fs.readdirSync(rootUploadDir);
        const result = [];

        pcFolders.forEach(pc => {
            const pcPath = path.join(rootUploadDir, pc);
            // Skip root operating system directories if they pop up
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
    } catch (e) {
        res.json([]);
    }
});

// Dynamic routing controller to retrieve the stored images safely
app.get('/view/:pc/:photo', (req, res) => {
    const filePath = path.join(rootUploadDir, req.params.pc, req.params.photo);
    if (fs.existsSync(filePath)) {
        res.sendFile(filePath);
    } else {
        res.status(404).send('Image file not found.');
    }
});

app.listen(PORT, () => {
    console.log(`Server environment securely listening on port ${PORT}`);
});
