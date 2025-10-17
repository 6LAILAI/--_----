const express = require('express');
const multer = require('multer');
const path = require('path');
const converter = require('./server'); // 修复模块引入
const fs = require('fs');

const app = express();
const upload = multer({ dest: 'uploads/' });

// 确保uploads目录存在
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}

// 使用根目录作为静态文件目录
app.use(express.static(path.join(__dirname, '..')));

app.post('/convert', upload.single('file'), async (req, res) => {
    try {
        const result = await converter.convert(req.file.path);
        
        // 删除临时上传的文件
        fs.unlink(req.file.path, (err) => {
            if (err) console.error('删除临时文件失败:', err);
        });
        
        // 生成下载链接HTML
        const downloadLinks = result.map(filePath => {
            const fileName = path.basename(filePath);
            return `<a href="${filePath}" target="_blank">下载 ${fileName}</a>`;
        }).join('<br>');
        
        res.json({
            success: true,
            message: '转换成功！请点击下方链接下载文件：',
            downloadLinks: downloadLinks,
            files: result
        });
    } catch (error) {
        // 即使出错也尝试删除临时文件
        if (req.file && req.file.path) {
            fs.unlink(req.file.path, (err) => {
                if (err) console.error('删除临时文件失败:', err);
            });
        }
        
        res.status(500).json({ 
            success: false,
            message: '转换失败：' + error.message 
        });
    }
});

app.listen(3000, () => {
    console.log('服务器正在运行，访问 http://localhost:3000');
});