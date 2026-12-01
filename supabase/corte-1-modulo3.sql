-- Corte 1 (Módulo 3): pone los 9 videos en orden, las capas de los módulos 3 y 4, y deja abiertas
-- para quien entró por US$1 las partes 1 y 2 (las dos primeras clases del módulo).
-- Los videos son de Bunny Stream (library 808490). Se puede correr varias veces.

-- 1) Videos del Módulo 3, por orden de clase (1 a 9).
update public.lessons l
set video_url = 'https://iframe.mediadelivery.net/embed/808490/' || v.guid
from (values
  (1, '7f3276ed-b825-4402-a3ed-ae21eb632219'),
  (2, 'f7413b6c-4923-4c0d-aab9-8c0c0377856d'),
  (3, '9f3dfd8f-feb1-493e-ac4c-712570c87ecf'),
  (4, '040054ac-4bf6-4e72-aa85-1ec30733b8fe'),
  (5, '68f9ccde-248e-416b-b41d-4b4ab096a98a'),
  (6, 'd97a0b98-df9d-47af-89a7-62fec38db200'),
  (7, '5b63491a-27b7-44d9-ac3b-7627e89f997c'),
  (8, '609916d0-baa7-420b-a8cb-7e46e10482ec'),
  (9, '56b1c79c-97d2-409d-911f-cff685c86729')
) as v(pos, guid)
join public.modules m on m.position = 3
where l.module_id = m.id and l.position = v.pos;

-- 1b) Nombres según el orden grabado: Parte 1 = Introducción al corte, y después Parte 2, 3... hasta la 9.
update public.lessons l
set title = case when l.position = 1 then 'Parte 1: Introducción al corte' else 'Parte ' || l.position end,
    description = 'Corte 1, parte ' || l.position || ' de 9.'
from public.modules m
where l.module_id = m.id and m.position = 3 and l.position between 1 and 9;

-- 2) Capas verticales (las imágenes están en /public/curso del sitio).
update public.modules set cover_url = '/curso/modulo-3-corte-1.jpg' where position = 3;
update public.modules set cover_url = '/curso/modulo-4-corte-2.jpg' where position = 4;

-- 3) US$1: solo las partes 1 y 2 del Corte 1 quedan abiertas (el resto del módulo, con candado).
update public.lessons l set incluido_en_prueba = (l.position <= 2)
from public.modules m
where l.module_id = m.id and m.position = 3;

-- 4) Verificación: 9 clases con video, y las 2 primeras con incluido_en_prueba = true.
select l.position, l.title, l.incluido_en_prueba, l.video_url
from public.lessons l join public.modules m on m.id = l.module_id
where m.position = 3 order by l.position;
