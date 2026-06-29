import os

def ent(id, lbl, x, y, w=200, h=40, fill='#dae8fc', stroke='#6c8ebf'):
    return '<mxCell id="{}" value="{}" style="rounded=0;whiteSpace=wrap;html=1;fillColor={};strokeColor={};fontSize=12;fontStyle=1;" vertex="1" parent="1"><mxGeometry x="{}" y="{}" width="{}" height="{}" as="geometry"/></mxCell>'.format(id, lbl, fill, stroke, x, y, w, h)

def atr(id, lbl, x, y, w=130, h=32, pk=False, fk=False):
    if pk:
        fill, stroke, extra = '#ffe6cc', '#d6b656', ';fontStyle=4'
    elif fk:
        fill, stroke, extra = '#f8cecc', '#b85450', ';fontStyle=2'
    else:
        fill, stroke, extra = '#f5f5f5', '#666666', ''
    return '<mxCell id="{}" value="{}" style="ellipse;whiteSpace=wrap;html=1;fillColor={};strokeColor={};fontSize=10{};" vertex="1" parent="1"><mxGeometry x="{}" y="{}" width="{}" height="{}" as="geometry"/></mxCell>'.format(id, lbl, fill, stroke, extra, x, y, w, h)

def rel(id, lbl, x, y, w=120, h=50, fill='#d5e8d4', stroke='#82b366'):
    return '<mxCell id="{}" value="{}" style="rhombus;whiteSpace=wrap;html=1;fillColor={};strokeColor={};fontSize=11;fontStyle=1;" vertex="1" parent="1"><mxGeometry x="{}" y="{}" width="{}" height="{}" as="geometry"/></mxCell>'.format(id, lbl, fill, stroke, x, y, w, h)

def edg(id, s, t, lbl=''):
    return '<mxCell id="{}" value="{}" style="edgeStyle=orthogonalEdgeStyle;html=1;strokeColor=#555555;fontSize=9;" edge="1" source="{}" target="{}" parent="1"><mxGeometry relative="1" as="geometry"/></mxCell>'.format(id, lbl, s, t)

cells = []
cells.append('<mxCell id="0"/><mxCell id="1" parent="0"/>')
cells.append('<mxCell id="T" value="ERD - RSS Database (Chen Notation)" style="text;html=1;fontSize=16;fontStyle=1;align=center;fillColor=none;strokeColor=none;" vertex="1" parent="1"><mxGeometry x="800" y="20" width="800" height="35" as="geometry"/></mxCell>')

# USERS
cells.append(ent('EU', 'users', 200, 200, 180, 40, '#dae8fc', '#6c8ebf'))
ua = [('UA1','id',60,100,True,False),('UA2','full_name',210,100,False,False),('UA3','email',360,100,False,False),
      ('UA4','password_hash',60,155,False,False),('UA5','phone',210,155,False,False),('UA6','role',360,155,False,False),
      ('UA7','department',60,250,False,False),('UA8','is_active',210,250,False,False),('UA9','created_at',360,250,False,False)]
for id,l,x,y,p,f in ua:
    cells.append(atr(id,l,x,y,130,32,p,f))
    cells.append(edg('E'+id,'EU',id))

# CANDIDATES
cells.append(ent('EC', 'candidates', 750, 200, 200, 40, '#d5e8d4', '#82b366'))
ca = [('CA1','id',580,80,True,False),('CA2','full_name',730,80,False,False),('CA3','email',880,80,False,False),
      ('CA4','password_hash',1030,80,False,False),('CA5','phone',580,135,False,False),('CA6','address',730,135,False,False),
      ('CA7','date_of_birth',880,135,False,False),('CA8','gender',1030,135,False,False),
      ('CA9','education',580,310,False,False),('CA10','field_of_study',730,310,False,False),
      ('CA11','skills',880,310,False,False),('CA12','experience',1030,310,False,False),
      ('CA13','resume_path',580,355,False,False),('CA14','resume_text',730,355,False,False),
      ('CA15','is_active',880,355,False,False),('CA16','created_at',1030,355,False,False)]
for id,l,x,y,p,f in ca:
    cells.append(atr(id,l,x,y,130,32,p,f))
    cells.append(edg('E'+id,'EC',id))

# JOBS
cells.append(ent('EJ', 'jobs', 1350, 200, 180, 40, '#fff2cc', '#d6b656'))
ja = [('JA1','id',1200,80,True,False),('JA2','title',1360,80,False,False),('JA3','description',1530,80,False,False),
      ('JA4','required_skills',1200,135,False,False),('JA5','required_experience',1360,135,False,False),
      ('JA6','required_education',1530,135,False,False),('JA7','location',1200,310,False,False),
      ('JA8','job_type',1360,310,False,False),('JA9','deadline',1530,310,False,False),
      ('JA10','status',1200,355,False,False),('JA11','created_by',1360,355,False,True),
      ('JA12','created_at',1530,355,False,False)]
for id,l,x,y,p,f in ja:
    cells.append(atr(id,l,x,y,140,32,p,f))
    cells.append(edg('E'+id,'EJ',id))

# APPLICATIONS
cells.append(ent('EA', 'applications', 850, 700, 200, 40, '#e1d5e7', '#9673a6'))
aa = [('AA1','id',680,620,True,False),('AA2','candidate_id',830,620,False,True),('AA3','job_id',980,620,False,True),
      ('AA4','resume_path',680,810,False,False),('AA5','resume_text',830,810,False,False),('AA6','status',980,810,False,False),
      ('AA7','auto_applied',680,855,False,False),('AA8','match_score',830,855,False,False),
      ('AA9','screened_at',980,855,False,False),('AA10','created_at',830,900,False,False)]
for id,l,x,y,p,f in aa:
    cells.append(atr(id,l,x,y,130,32,p,f))
    cells.append(edg('E'+id,'EA',id))

# RESUME_FEATURES
cells.append(ent('ERF', 'resume_features', 150, 900, 190, 40, '#f8cecc', '#b85450'))
rfa = [('RFA1','id',60,820,True,False),('RFA2','application_id',230,820,False,True),
       ('RFA3','extracted_skills',60,990,False,False),('RFA4','extracted_experience',230,990,False,False),
       ('RFA5','extracted_education',400,990,False,False),('RFA6','matched_skills',60,1040,False,False),
       ('RFA7','match_confidence',230,1040,False,False),('RFA8','predicted_role',400,1040,False,False)]
for id,l,x,y,p,f in rfa:
    cells.append(atr(id,l,x,y,140,32,p,f))
    cells.append(edg('E'+id,'ERF',id))

# NOTIFICATIONS
cells.append(ent('EN', 'notifications', 850, 1150, 190, 40, '#ffe6cc', '#d6b656'))
na = [('NA1','id',680,1070,True,False),('NA2','candidate_id',830,1070,False,True),('NA3','type',980,1070,False,False),
      ('NA4','title',680,1270,False,False),('NA5','message',830,1270,False,False),('NA6','job_id',980,1270,False,True),
      ('NA7','is_read',680,1320,False,False),('NA8','created_at',830,1320,False,False)]
for id,l,x,y,p,f in na:
    cells.append(atr(id,l,x,y,130,32,p,f))
    cells.append(edg('E'+id,'EN',id))

# SCREENING_LOGS
cells.append(ent('ESL', 'screening_logs', 1400, 850, 190, 40, '#d5e8d4', '#82b366'))
sla = [('SLA1','id',1310,770,True,False),('SLA2','application_id',1480,770,False,True),
       ('SLA3','action',1650,770,False,False),('SLA4','performed_by',1310,970,False,True),
       ('SLA5','note',1480,970,False,False),('SLA6','created_at',1650,970,False,False)]
for id,l,x,y,p,f in sla:
    cells.append(atr(id,l,x,y,140,32,p,f))
    cells.append(edg('E'+id,'ESL',id))

# RELATIONSHIPS
cells.append(rel('R1','POSTS',570,200,120,50,'#fff2cc','#d6b656'))
cells.append(edg('RE1','EU','R1','1'))
cells.append(edg('RE2','R1','EJ','N'))

cells.append(rel('R2','SUBMITS',680,530,120,50,'#e1d5e7','#9673a6'))
cells.append(edg('RE3','EC','R2','1'))
cells.append(edg('RE4','R2','EA','N'))

cells.append(rel('R3','HAS',1180,530,120,50,'#e1d5e7','#9673a6'))
cells.append(edg('RE5','EJ','R3','1'))
cells.append(edg('RE6','R3','EA','N'))

cells.append(rel('R4','HAS FEAT.',420,800,110,50,'#f8cecc','#b85450'))
cells.append(edg('RE7','EA','R4','1'))
cells.append(edg('RE8','R4','ERF','1'))

cells.append(rel('R5','LOGS',1230,780,100,50,'#d5e8d4','#82b366'))
cells.append(edg('RE9','EA','R5','1'))
cells.append(edg('RE10','R5','ESL','N'))

cells.append(rel('R6','RECEIVES',680,980,120,50,'#ffe6cc','#d6b656'))
cells.append(edg('RE11','EC','R6','1'))
cells.append(edg('RE12','R6','EN','N'))

cells.append(rel('R7','TRIGGERS',1160,1050,120,50,'#ffe6cc','#d6b656'))
cells.append(edg('RE13','EJ','R7','1'))
cells.append(edg('RE14','R7','EN','N'))

inner = ''.join(cells)

xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
xml += '<mxfile host="app.diagrams.net" version="21.0.0" type="device">\n'
xml += '  <diagram id="erd" name="RSS ERD Chen Notation">\n'
xml += '    <mxGraphModel width="2200" height="1500" dx="1422" dy="762" grid="1" gridSize="10" page="1" pageWidth="2200" pageHeight="1500" math="0" shadow="0">\n'
xml += '      <root>' + inner + '</root>\n'
xml += '    </mxGraphModel>\n'
xml += '  </diagram>\n'
xml += '</mxfile>\n'

with open('rss-erd-chen.drawio', 'w', encoding='utf-8') as f:
    f.write(xml)

print('OK:', os.path.getsize('rss-erd-chen.drawio'), 'bytes')
