export function normalizarContagem(valor,unidade) {
    const v=String(valor??'').trim().replace(',','.');
    if(!/^\d{1,12}(?:\.\d{1,3})?$/.test(v)||(unidade==='UN'&&/[1-9]/.test(v.split('.')[1]||'')))throw new Error('Informe uma contagem não negativa e compatível com a unidade.');
    const [i,f='']=v.split('.');
    return BigInt(i).toString()+'.'+f.padEnd(3,'0');
}
export function diferencaContagem(contagem,saldo,unidade) {
    if(contagem==null||String(contagem).trim()==='')return null;
    const mil=v=>{const [i,f]=normalizarContagem(v,unidade).split('.');return BigInt(i)*1000n+BigInt(f);};
    const n=mil(contagem)-mil(saldo);
    const a=n<0n?-n:n;
    return (n<0n?'-':n>0n?'+':'')+String(a/1000n)+'.'+String(a%1000n).padStart(3,'0');
}
