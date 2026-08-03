const fs = require('fs')
const path = require('path')
const PDFDocument = require('pdfkit')

// Ensure uploads/receipts folder exists
const uploadsDir = path.resolve(__dirname, '../public/uploads')
const receiptsDir = path.join(uploadsDir, 'receipts')
if (!fs.existsSync(receiptsDir)) {
  fs.mkdirSync(receiptsDir, { recursive: true })
}

/**
 * Converts a numeric amount to Rupees and Paise in words.
 */
function numberToWords(amount) {
  const num = parseFloat(amount)
  if (isNaN(num) || num < 0) return 'Zero Rupees Only'
  
  const rupees = Math.floor(num)
  const paise = Math.round((num - rupees) * 100)
  
  function convertSection(n) {
    const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 
                   'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
    
    if (n < 20) return ones[n]
    const digit = n % 10
    return tens[Math.floor(n / 10)] + (digit !== 0 ? ' ' + ones[digit] : '')
  }
  
  function convert(n) {
    if (n === 0) return ''
    let str = ''
    
    // Crores
    if (Math.floor(n / 10000000) > 0) {
      str += convert(Math.floor(n / 10000000)) + ' Crore '
      n = n % 10000000
    }
    // Lakhs
    if (Math.floor(n / 100000) > 0) {
      str += convert(Math.floor(n / 100000)) + ' Lakh '
      n = n % 100000
    }
    // Thousands
    if (Math.floor(n / 1000) > 0) {
      str += convert(Math.floor(n / 1000)) + ' Thousand '
      n = n % 1000
    }
    // Hundreds
    if (Math.floor(n / 100) > 0) {
      str += convert(Math.floor(n / 100)) + ' Hundred '
      n = n % 100
    }
    // Ones / Tens
    if (n > 0) {
      if (str !== '') str += 'and '
      str += convertSection(n)
    }
    
    return str.trim()
  }
  
  let result = ''
  if (rupees === 0) {
    result = 'Zero Rupees'
  } else {
    result = convert(rupees) + ' Rupees'
  }
  
  if (paise > 0) {
    result += ' and ' + convertSection(paise) + ' Paise'
  }
  
  return result + ' Only'
}

/**
 * Format helper for currency displaying.
 */
function formatCurrency(amount) {
  const val = parseFloat(amount)
  if (isNaN(val)) return '₹0.00'
  return '₹' + val.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

async function resolveImageSource(imgPathOrUrl, uploadsDir) {
  if (!imgPathOrUrl) return null
  if (imgPathOrUrl.startsWith('http://') || imgPathOrUrl.startsWith('https://')) {
    try {
      const response = await fetch(imgPathOrUrl)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const arrayBuffer = await response.arrayBuffer()
      return Buffer.from(arrayBuffer)
    } catch (err) {
      console.error(`Failed to download image ${imgPathOrUrl}:`, err.message)
      return null
    }
  } else if (imgPathOrUrl.startsWith('/uploads/')) {
    return path.join(uploadsDir, imgPathOrUrl.replace('/uploads/', ''))
  } else if (require('fs').existsSync(imgPathOrUrl)) {
    return imgPathOrUrl
  }
  return null
}

/**
 * Safe image renderer helper for PDFKit.
 * Accepts local paths or Buffers and falls back to a drawn box on error.
 */
function drawImageSafely(doc, imageSource, x, y, options) {
  if (!imageSource) {
    drawPlaceholderBox(doc, x, y, options.width || 80, options.height || 40, 'No Image')
    return
  }
  
  try {
    if (Buffer.isBuffer(imageSource)) {
      doc.image(imageSource, x, y, options)
    } else if (typeof imageSource === 'string' && fs.existsSync(imageSource)) {
      doc.image(imageSource, x, y, options)
    } else {
      drawPlaceholderBox(doc, x, y, options.width || 80, options.height || 40, 'Image Missing')
    }
  } catch (err) {
    console.error(`Failed to draw PDF image:`, err.message)
    drawPlaceholderBox(doc, x, y, options.width || 80, options.height || 40, 'Error Loading')
  }
}

function drawPlaceholderBox(doc, x, y, width, height, text) {
  doc.save()
  doc.rect(x, y, width, height)
     .strokeColor('#CBD5E1')
     .lineWidth(1)
     .dash(4, { space: 2 })
     .stroke()
  
  doc.fillColor('#94A3B8')
     .fontSize(8)
     .text(text, x, y + height / 2 - 4, { width, align: 'center' })
  doc.restore()
}

/**
 * Main Service method to render the PDF file from the JSON snapshot.
 */
exports.generatePdf = async (receipt, snapshot) => {
  return new Promise(async (resolve, reject) => {
    try {
      const filename = `receipt_${receipt.id}_${Date.now()}.pdf`
      const relativePath = `/uploads/receipts/${filename}`
      const absolutePath = path.join(receiptsDir, filename)
      
      const doc = new PDFDocument({ size: 'A4', margin: 40 })
      const stream = fs.createWriteStream(absolutePath)
      
      doc.pipe(stream)
      
      // Color Palette Constants
      const C = {
        primary: '#1E3A8A', // Deep Blue
        secondary: '#0F766E', // Teal
        text: '#1E293B', // Ink Slate
        muted: '#64748B', // Cool Muted Gray
        bgLight: '#F8FAFC', // Slate background fill
        border: '#E2E8F0', // Border line
        success: '#15803D' // Green for receipts
      }
      
      // 1. Header Area
      const { ReceiptTemplate } = require('../models')
      const liveTemplate = await ReceiptTemplate.findOne({ where: { schoolId: receipt.schoolId } }) || {}

      const school = snapshot.school || {}
      school.logoUrl = liveTemplate.logoUrl || school.logoUrl
      school.address = liveTemplate.address || school.address
      school.phone = liveTemplate.phone || school.phone
      school.email = liveTemplate.email || school.email
      school.gstNumber = liveTemplate.gstNumber || school.gstNumber

      const template = snapshot.template || {}
      template.footerText = liveTemplate.footerText || template.footerText

      // Pre-fetch images asynchronously before building the PDF
      const logoImageSource = await resolveImageSource(school.logoUrl, uploadsDir)
      const signatureImageSource = await resolveImageSource(template.signatureUrl, uploadsDir)

      // Draw Branding Line Accent
      doc.rect(0, 0, 595.28, 15).fill(C.primary)
      
      // School Logo
      drawImageSafely(doc, logoImageSource, 40, 35, { width: 60, height: 60 })
      
      // School Contact Details on Right
      doc.fillColor(C.primary)
         .fontSize(16)
         .font('Helvetica-Bold')
         .text(school.name || 'Sikshalaya Academy', 115, 35, { width: 280 })
      
      let headerY = doc.y + 4
      doc.fillColor(C.text)
         .fontSize(8)
         .font('Helvetica')
         .text(school.address || '', 115, headerY, { width: 280 })
      
      headerY = doc.y + 2
      doc.text(`Phone: ${school.phone || '—'}  |  Email: ${school.email || '—'}`, 115, headerY, { width: 280 })
      
      if (school.gstNumber) {
        headerY = doc.y + 2
        doc.text(`GSTIN: ${school.gstNumber}`, 115, headerY)
      }
      
      // Title Block on Right Side
      doc.rect(420, 35, 135, 60).fill(C.bgLight)
      doc.rect(420, 35, 135, 60).strokeColor(C.border).lineWidth(1).stroke()
      
      doc.fillColor(C.primary)
         .fontSize(11)
         .font('Helvetica-Bold')
         .text('FEE RECEIPT', 420, 47, { width: 135, align: 'center' })
      
      const formattedReceiptNumber = `${receipt.prefix}/${receipt.academicYearCode}/${String(receipt.sequenceNumber).padStart(6, '0')}`
      doc.fillColor(C.text)
         .fontSize(8)
         .text(formattedReceiptNumber, 420, 62, { width: 135, align: 'center' })
      
      const statusLabel = receipt.status === 'VOID' ? 'VOIDED' : (receipt.status === 'REPLACED' ? 'REPLACED' : 'ORIGINAL')
      const statusColor = receipt.status === 'VOID' ? '#EF4444' : (receipt.status === 'REPLACED' ? '#F59E0B' : C.success)
      
      doc.fillColor(statusColor)
         .font('Helvetica-Bold')
         .fontSize(8)
         .text(statusLabel, 420, 75, { width: 135, align: 'center' })
      
      // Divider
      let dividerY = Math.max(110, doc.y + 15)
      doc.moveTo(40, dividerY).lineTo(555, dividerY).strokeColor(C.border).lineWidth(1.5).stroke()
      
      // 2. Student & Billing Metadata Grid
      const student = snapshot.student || {}
      const payment = snapshot.payment || {}
      
      let gridTop = dividerY + 10
      doc.rect(40, gridTop, 515, 60).fill(C.bgLight)
      doc.rect(40, gridTop, 515, 60).strokeColor(C.border).lineWidth(1).stroke()
      
      // Left Column Metadata
      doc.fillColor(C.muted).font('Helvetica').fontSize(8).text('Student Name:', 50, gridTop + 10)
      doc.fillColor(C.text).font('Helvetica-Bold').fontSize(9).text(student.name || '—', 130, gridTop + 10)
      
      doc.fillColor(C.muted).font('Helvetica').fontSize(8).text('Admission No:', 50, gridTop + 25)
      doc.fillColor(C.text).font('Helvetica').fontSize(9).text(student.admissionNo || '—', 130, gridTop + 25)
      
      doc.fillColor(C.muted).font('Helvetica').fontSize(8).text('Class & Section:', 50, gridTop + 40)
      doc.fillColor(C.text).font('Helvetica').fontSize(9).text(`${student.class || '—'} - ${student.section || '—'}`, 130, gridTop + 40)
      
      // Right Column Metadata
      doc.fillColor(C.muted).font('Helvetica').fontSize(8).text('Receipt Date:', 320, gridTop + 10)
      doc.fillColor(C.text).font('Helvetica').fontSize(9).text(payment.receiptDate || '—', 410, gridTop + 10)
      
      doc.fillColor(C.muted).font('Helvetica').fontSize(8).text('Academic Year:', 320, gridTop + 25)
      doc.fillColor(C.text).font('Helvetica').fontSize(9).text(student.academicYear || '—', 410, gridTop + 25)
      
      doc.fillColor(C.muted).font('Helvetica').fontSize(8).text('Guardian Name:', 320, gridTop + 40)
      doc.fillColor(C.text).font('Helvetica').fontSize(9).text(student.guardianName || '—', 410, gridTop + 40)
      
      // 3. Itemized Allocations Table
      let tableTitleY = gridTop + 80
      doc.fillColor(C.primary).font('Helvetica-Bold').fontSize(11).text('Payment Allocations Breakdown', 40, tableTitleY)
      
      // Table Header
      const tableTop = tableTitleY + 20
      doc.rect(40, tableTop, 515, 20).fill(C.primary)
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8)
      doc.text('S.No.', 50, tableTop + 6, { width: 30 })
      doc.text('Fee Head Description', 90, tableTop + 6, { width: 220 })
      doc.text('Installment Snapshot', 320, tableTop + 6, { width: 120 })
      doc.text('Allocated Paid Amount', 440, tableTop + 6, { width: 110, align: 'right' })
      
      let currentY = tableTop + 20
      const allocations = snapshot.allocations || []
      
      doc.font('Helvetica').fontSize(8).fillColor(C.text)
      allocations.forEach((alloc, index) => {
        // Alternating background
        if (index % 2 === 1) {
          doc.rect(40, currentY, 515, 20).fill('#F8FAFC')
        }
        
        doc.fillColor(C.text)
           .text(String(index + 1), 50, currentY + 6, { width: 30 })
           .text(alloc.feeHeadName || '—', 90, currentY + 6, { width: 220 })
           .text(alloc.installmentName || '—', 320, currentY + 6, { width: 120 })
           .text(formatCurrency(alloc.allocatedAmount), 440, currentY + 6, { width: 110, align: 'right' })
        
        // Bottom border line
        doc.moveTo(40, currentY + 20).lineTo(555, currentY + 20).strokeColor(C.border).lineWidth(0.5).stroke()
        currentY += 20
      })
      
      // 4. Summary & Calculations Block
      const totals = snapshot.totals || {}
      const sumTop = currentY + 15
      
      // Draw background box for calculations
      doc.rect(340, sumTop, 215, 75).fill('#F1F5F9')
      doc.rect(340, sumTop, 215, 75).strokeColor(C.border).lineWidth(1).stroke()
      
      doc.fillColor(C.text).font('Helvetica').fontSize(8)
      
      doc.text('Total Scheduled Charges:', 350, sumTop + 10)
      doc.text(formatCurrency(totals.totalCharges), 480, sumTop + 10, { width: 65, align: 'right' })
      
      doc.text('Concessions / Discounts:', 350, sumTop + 25)
      doc.text(`(-) ${formatCurrency(totals.totalDiscount)}`, 480, sumTop + 25, { width: 65, align: 'right' })
      
      doc.text('Amount Paid Now:', 350, sumTop + 40)
      doc.font('Helvetica-Bold').text(formatCurrency(totals.amountPaidNow), 480, sumTop + 40, { width: 65, align: 'right' })
      
      doc.moveTo(345, sumTop + 55).lineTo(550, sumTop + 55).strokeColor('#CBD5E1').lineWidth(0.5).stroke()
      
      doc.font('Helvetica-Bold').fillColor(C.primary).text('Remaining Outstanding:', 350, sumTop + 62)
      doc.text(formatCurrency(totals.outstandingBalanceAfter), 480, sumTop + 62, { width: 65, align: 'right' })
      
      // Amount in Words (Left Side)
      doc.fillColor(C.text).font('Helvetica-Bold').fontSize(8).text('Amount Paid in Words:', 40, sumTop + 10)
      doc.font('Helvetica-Oblique').fontSize(9).text(numberToWords(totals.amountPaidNow), 40, sumTop + 22, { width: 280 })
      
      // Concession List detail if present
      const concessions = snapshot.concessions || []
      if (concessions.length > 0) {
        doc.fillColor(C.muted).font('Helvetica').fontSize(7).text('Applied Concessions:', 40, sumTop + 45)
        let concY = sumTop + 55
        concessions.forEach(c => {
          doc.text(`• ${c.concessionType}: ${c.percentage ? c.percentage + '%' : formatCurrency(c.amount)}`, 40, concY)
          concY += 10
        })
      }
      
      // 5. Payment Transaction Details Block
      const payDetailsTop = sumTop + 90
      doc.rect(40, payDetailsTop, 515, 32).fill(C.bgLight)
      doc.rect(40, payDetailsTop, 515, 32).strokeColor(C.border).lineWidth(1).stroke()
      
      doc.fillColor(C.text).font('Helvetica').fontSize(8)
      doc.text('Payment Mode:', 50, payDetailsTop + 12)
      doc.font('Helvetica-Bold').text(payment.paymentMethod || 'CASH', 120, payDetailsTop + 12)
      
      doc.font('Helvetica').text('Transaction Reference:', 200, payDetailsTop + 12)
      doc.font('Helvetica-Bold').text(payment.referenceNumber || 'N/A', 300, payDetailsTop + 12)
      
      doc.font('Helvetica').text('Collected By:', 410, payDetailsTop + 12)
      doc.font('Helvetica-Bold').text(payment.collectorName || 'Administrator', 475, payDetailsTop + 12)
      
      // 6. Signatures & QR Code Area
      const sigTop = payDetailsTop + 50
      
      // Verification Token
      doc.fillColor(C.muted).font('Helvetica').fontSize(7)
      doc.text(`Verification Token: ${receipt.verificationToken}`, 40, sigTop + 60)
      doc.text('Secure cryptographic verification code generated on payment checkout.', 40, sigTop + 70)
      
      // School Signature Brand Image
      if (template.signatureUrl) {
        drawImageSafely(doc, signatureImageSource, 430, sigTop - 10, { width: 100, height: 40 })
      }
      
      // Signature lines
      doc.moveTo(420, sigTop + 35).lineTo(530, sigTop + 35).strokeColor(C.border).lineWidth(1).stroke()
      doc.fillColor(C.text).font('Helvetica').fontSize(8)
      doc.text('Authorized Signatory', 420, sigTop + 42, { width: 110, align: 'center' })
      
      // Replaced history linkage banner if voided
      if (receipt.status === 'VOID') {
        doc.save()
        doc.rect(40, sigTop, 250, 45).fill('#FEF2F2')
        doc.rect(40, sigTop, 250, 45).strokeColor('#EF4444').lineWidth(1).stroke()
        doc.fillColor('#991B1B').font('Helvetica-Bold').fontSize(8)
        doc.text('VOID RECEIPT HISTORY WARNING', 50, sigTop + 8)
        doc.font('Helvetica').fontSize(7)
        doc.text(`Reason: ${receipt.replacementReason || 'Administrative Void'}`, 50, sigTop + 18, { width: 230 })
        if (receipt.replacementReceiptId) {
          doc.text(`Replaced by Receipt ID: ${receipt.replacementReceiptId}`, 50, sigTop + 28)
        }
        doc.restore()
      } else if (receipt.originalReceiptId) {
        doc.save()
        doc.rect(40, sigTop, 250, 45).fill('#FFFBEB')
        doc.rect(40, sigTop, 250, 45).strokeColor('#F59E0B').lineWidth(1).stroke()
        doc.fillColor('#92400E').font('Helvetica-Bold').fontSize(8)
        doc.text('REPLACEMENT RECEIPT', 50, sigTop + 8)
        doc.font('Helvetica').fontSize(7)
        doc.text(`Replaced voided Receipt ID: ${receipt.originalReceiptId}`, 50, sigTop + 20)
        doc.text(`Reason: ${receipt.replacementReason || 'Correction'}`, 50, sigTop + 30, { width: 230 })
        doc.restore()
      }
      
      // Footer text
      const footerTextVal = template.footerText || 'Thank you for your payment. This is a computer-generated receipt.'
      doc.moveTo(40, 750).lineTo(555, 750).strokeColor(C.border).lineWidth(1).stroke()
      doc.fillColor(C.muted).fontSize(7).text(footerTextVal, 40, 760, { width: 515, align: 'center' })
      
      doc.end()
      
      stream.on('finish', () => {
        resolve({ absolutePath, relativePath })
      })
      
      stream.on('error', (err) => {
        reject(err)
      })
      
    } catch (err) {
      reject(err)
    }
  })
}
