// Local-only resizing; the original image never leaves the browser.
export async function prepareLogo(file:File):Promise<string>{
 if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('اختر صورة PNG أو JPEG أو WebP.');
 if(file.size>5*1024*1024)throw new Error('الصورة كبيرة جدًا. اختر صورة أصغر من 5MB.');
 const bitmap=await createImageBitmap(file);
 try{
 const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
 const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
 const ctx=canvas.getContext('2d');if(!ctx)throw new Error('تعذّر تجهيز الصورة. جرّب متصفحًا أحدث.');
 ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
 for(const quality of [.9,.75,.55]){const result=canvas.toDataURL('image/webp',quality);if(result.length<160000)return result;}
 throw new Error('تعذّر تصغير الشعار. اختر صورة أبسط أو أصغر.');
 }finally{bitmap.close();}
}
