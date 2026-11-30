// Conversão exata: quantidade de embalagens inteira × fator na unidade base.
export function converterEmbalagens(quantidade,fator) {
    const q=String(quantidade).trim();
    const f=String(fator).trim().replace(',','.');
    if(!/^\d{1,12}$/.test(q)||BigInt(q)<=0n||!/^\d{1,12}(?:\.\d{1,3})?$/.test(f))throw new Error('Informe uma quantidade inteira positiva de embalagens.');
    const [i,d='']=f.split('.');
    const n=BigInt(i)*1000n+BigInt(d.padEnd(3,'0'));
    const total=BigInt(q)*n;
    if(n<=0n||total>999999999999999n)throw new Error('Quantidade convertida inválida.');
    return String(total/1000n)+'.'+String(total%1000n).padStart(3,'0');
}
export function normalizarConsumo(valor,unidade) {
    const v=String(valor).trim().replace(',','.');
    if(!/^\d{1,12}(?:\.\d{1,3})?$/.test(v)||!/[1-9]/.test(v)||(unidade==='UN'&&/[1-9]/.test(v.split('.')[1]||'')))throw new Error('Informe quantidade positiva, com até três casas decimais (unidades inteiras para UN).');
    return v;
}
