# wms-front

فرانت ماژول **درختواره کالا و اطلاعات پایه** برای نرم‌افزار انبارداری بارکدی.

## ساختار پوشه‌ها

```
src/app/
├── app.component.*          # شِل و سایدبار
├── app.config.ts
├── app.routes.ts
├── core/
│   ├── models/coding.models.ts
│   └── services/
│       ├── measurement-unit.mock.service.ts
│       ├── product-tree.mock.service.ts
│       ├── product-tree.seed.ts
│       └── product-tree.store.ts
└── features/
    ├── product-tree/        # درخت ۵ سطحی + فرم آیتم
    └── measurement-units/   # CRUD واحد شمارش
```

سلسله‌مراتب کدینگ:

`Segment → Group → Commodity → Attribute → Sequence`

هر سطح پایین‌تر فقط هنگام Expand از Mock Service (با `of()` + `delay()`) خوانده می‌شود.

## اجرا

```bash
npm install
npm start
```

اپ روی [http://localhost:4210](http://localhost:4210) بالا می‌آید.
