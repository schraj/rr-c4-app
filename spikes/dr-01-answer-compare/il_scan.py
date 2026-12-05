# Disassembles CAESOps.dll's DataOps.SetParameter enough to see which DbType it
# passes to Enterprise Library's AddInParameter. Usage: uv run --with dnfile python -I il_scan.py <dll>
import sys, dnfile
pe = dnfile.dnPE(sys.argv[1])
md = pe.net.mdtables
mref = {i+1: r for i, r in enumerate(md.MemberRef.rows)}
for i, m in enumerate(md.MethodDef.rows):
    name = str(m.Name)
    if name not in ('SetParameter', 'SetParameterValue', 'ChangeParameter', 'Execute_Sql'): continue
    off = pe.get_offset_from_rva(m.Rva)
    data = pe.__data__
    h = data[off]
    if h & 3 == 2: size = h >> 2; code = data[off+1:off+1+size]
    else:
        size = int.from_bytes(data[off+4:off+8], 'little'); code = data[off+12:off+12+size]
    print('==', name, 'size', size)
    j = 0
    while j < len(code):
        op = code[j]
        if op in (0x28, 0x6f, 0x73):  # call, callvirt, newobj
            tok = int.from_bytes(code[j+1:j+5], 'little'); tbl = tok >> 24; idx = tok & 0xffffff
            nm = str(mref[idx].Name) if tbl == 0x0a else (str(md.MethodDef.rows[idx-1].Name) if tbl == 0x06 else hex(tok))
            print(f'  {j:04x} call {nm}'); j += 5
        elif 0x16 <= op <= 0x1e: print(f'  {j:04x} ldc.i4.{op-0x16}'); j += 1
        elif op == 0x1f: print(f'  {j:04x} ldc.i4.s {code[j+1]}'); j += 2
        elif op == 0x20: print(f'  {j:04x} ldc.i4 {int.from_bytes(code[j+1:j+5],"little")}'); j += 5
        elif op == 0x72: print(f'  {j:04x} ldstr'); j += 5
        else: j += 1  # imprecise, enough to spot constants around calls
