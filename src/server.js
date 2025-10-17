const fs = require('fs');
const JSZip = require('jszip');
const markdownIt = require('markdown-it');
const pdf = require('html-pdf');
const { Document, Packer, Paragraph } = require('docx');
const path = require('path');

async function convert(zipPath) {
    try {
        const zip = await JSZip.loadAsync(fs.readFileSync(zipPath));
        const mdFiles = Object.keys(zip.files).filter(file => file.endsWith('.md'));
        const images = Object.keys(zip.files).filter(file => 
            ['.jpg', '.jpeg', '.png', '.gif', '.svg'].some(ext => 
                file.toLowerCase().endsWith(ext)
            )
        );

        if (mdFiles.length === 0) {
            throw new Error('ZIP文件中没有找到Markdown文件(.md)');
        }

        const md = markdownIt({
            html: true,
            linkify: true,
            typographer: true
        });
        let htmlContent = '';

        // 添加基本的HTML结构
        htmlContent += '<!DOCTYPE html><html lang="zh"><head><meta charset="UTF-8"><title>Markdown转换结果</title><style>body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; padding: 20px; }</style></head><body>';

        for (const mdFile of mdFiles) {
            const content = await zip.file(mdFile).async('string');
            htmlContent += md.render(content);
        }

        htmlContent += '</body></html>';

        // 处理图片 - 支持更多图片路径模式
        for (const image of images) {
            const imgData = await zip.file(image).async('base64');
            const ext = path.extname(image).toLowerCase().substring(1);
            const imgBase64 = `data:image/${ext === 'svg' ? 'svg+xml' : ext};base64,${imgData}`;
            
            // 匹配各种可能的图片引用格式
            const imageName = path.basename(image);
            const patterns = [
                new RegExp(image, 'g'),
                new RegExp(imageName, 'g'),
                new RegExp(`images/[^'"\\s]+\\.${ext}`, 'g'),
                new RegExp(`[^'"\\s]+\\.${ext}`, 'g')
            ];
            
            patterns.forEach(pattern => {
                htmlContent = htmlContent.replace(pattern, imgBase64);
            });
        }

        // 生成时间戳作为文件名前缀
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const outputFiles = [];

        // 生成PDF
        const pdfPath = `output/${timestamp}-output.pdf`;
        await new Promise((resolve, reject) => {
            pdf.create(htmlContent).toFile(pdfPath, (err, res) => {
                if (err) return reject(err);
                resolve(res);
            });
        });
        outputFiles.push(pdfPath);

        // 生成Word
        const doc = new Document();
        doc.addSection({
            children: [
                new Paragraph(htmlContent.replace(/<[^>]*>/g, '')), // 移除HTML标签
            ],
        });

        const docxPath = `output/${timestamp}-output.docx`;
        await Packer.toBuffer(doc).then((buffer) => {
            fs.writeFileSync(docxPath, buffer);
        });
        outputFiles.push(docxPath);

        // 生成HTML
        const htmlPath = `output/${timestamp}-output.html`;
        fs.writeFileSync(htmlPath, htmlContent);
        outputFiles.push(htmlPath);

        // 返回相对于静态目录的路径
        return outputFiles.map(file => file.replace('output/', '/output/'));
    } catch (error) {
        console.error('转换错误:', error);
        throw error;
    }
}

module.exports = { convert };