/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: activity_log
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `activity_log` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` varchar(50) DEFAULT NULL,
  `user_name` varchar(100) DEFAULT NULL,
  `action` varchar(50) NOT NULL,
  `target` varchar(50) DEFAULT NULL,
  `detail` text,
  `ip_address` varchar(45) DEFAULT NULL,
  `timestamp` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `activity_log_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB AUTO_INCREMENT = 498 DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: attendance
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `attendance` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employee_id` varchar(50) DEFAULT NULL,
  `date` date DEFAULT NULL,
  `clock_in` datetime DEFAULT NULL,
  `clock_out` datetime DEFAULT NULL,
  `work_hours` decimal(5, 2) DEFAULT '0.00',
  `notes` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: cash_flow
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `cash_flow` (
  `id` varchar(50) NOT NULL,
  `date` date NOT NULL,
  `type` enum('in', 'out') NOT NULL,
  `category` varchar(50) NOT NULL,
  `amount` int(11) NOT NULL,
  `description` text,
  `reference_id` varchar(50) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: categories
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `categories` (
  `id` varchar(50) NOT NULL,
  `name` varchar(50) NOT NULL,
  `type` enum(
  'atk',
  'fotocopy_supply',
  'percetakan_supply',
  'sparepart'
  ) NOT NULL,
  `emoji` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: customers
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `customers` (
  `id` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `address` text,
  `type` enum('walkin', 'corporate', 'vip', 'service') DEFAULT 'walkin',
  `company` varchar(100) DEFAULT NULL,
  `total_trx` int(11) DEFAULT '0',
  `total_spend` int(11) DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: design_assignments
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `design_assignments` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `task_id` varchar(50) NOT NULL COMMENT 'ID pesanan dari dp_tasks (localStorage)',
  `designer_id` varchar(50) NOT NULL COMMENT 'FK ke users (role=desainer)',
  `status` enum('ditugaskan', 'dikerjakan', 'selesai', 'dibatalkan') NOT NULL DEFAULT 'ditugaskan',
  `assigned_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `started_at` datetime DEFAULT NULL COMMENT 'Waktu operator klik Mulai Desain',
  `finished_at` datetime DEFAULT NULL COMMENT 'Waktu operator klik Selesai Desain',
  `catatan` text,
  `file_hasil_desain` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_da_designer` (`designer_id`),
  CONSTRAINT `fk_da_designer` FOREIGN KEY (`designer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB AUTO_INCREMENT = 12 DEFAULT CHARSET = utf8 COMMENT = 'Penugasan pesanan cetak ke operator desain';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: design_logs
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `design_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `order_item_id` varchar(50) NOT NULL,
  `technician_id` varchar(50) DEFAULT NULL COMMENT 'User yang menjalankan timer',
  `start_time` datetime NOT NULL,
  `end_time` datetime DEFAULT NULL COMMENT 'NULL = timer masih berjalan',
  `total_durasi_menit` int(11) DEFAULT NULL COMMENT 'Durasi manual (menit)',
  `tarif_per_jam` int(11) NOT NULL DEFAULT '50000' COMMENT 'Tarif desain saat sesi dicatat (Rp/jam)',
  `total_biaya_desain` int(11) DEFAULT NULL COMMENT 'Biaya desain (Rp)',
  `catatan` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_dl_order_item` (`order_item_id`),
  KEY `fk_dl_technician` (`technician_id`),
  CONSTRAINT `fk_dl_order_item` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_dl_technician` FOREIGN KEY (`technician_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB AUTO_INCREMENT = 4 DEFAULT CHARSET = utf8 COMMENT = 'Log sesi timer jasa desain';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: design_sessions
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `design_sessions` (
  `id` varchar(50) NOT NULL,
  `technician_id` varchar(50) DEFAULT NULL,
  `order_id` varchar(50) DEFAULT NULL,
  `start_time` datetime NOT NULL,
  `end_time` datetime DEFAULT NULL,
  `current_duration` int(11) NOT NULL DEFAULT '0',
  `hourly_rate` decimal(10, 2) NOT NULL DEFAULT '50000.00',
  `status` enum('Running', 'Paused', 'Completed') NOT NULL DEFAULT 'Running',
  PRIMARY KEY (`id`),
  KEY `fk_ds_technician` (`technician_id`),
  KEY `fk_ds_order` (`order_id`),
  CONSTRAINT `fk_ds_order` FOREIGN KEY (`order_id`) REFERENCES `offset_orders` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `fk_ds_technician` FOREIGN KEY (`technician_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Timer Desain per order offset';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: digital_printing
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `digital_printing` (
  `id` varchar(50) NOT NULL,
  `name` varchar(100) DEFAULT NULL,
  `price` decimal(15, 2) DEFAULT '0.00',
  `unit` varchar(20) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: dp_tasks
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `dp_tasks` (
  `id` varchar(50) NOT NULL,
  `status` varchar(50) NOT NULL DEFAULT 'menunggu_desain',
  `customerName` varchar(100) DEFAULT NULL,
  `customerId` varchar(50) DEFAULT NULL,
  `title` varchar(200) DEFAULT NULL,
  `material_id` varchar(50) DEFAULT NULL,
  `material_name` varchar(100) DEFAULT NULL,
  `dimensions_w` decimal(10, 2) DEFAULT NULL,
  `dimensions_h` decimal(10, 2) DEFAULT NULL,
  `material_price` decimal(15, 2) DEFAULT '0.00',
  `design_price` decimal(15, 2) DEFAULT '0.00',
  `priority` varchar(50) DEFAULT 'normal',
  `pesan_desainer` text,
  `type` varchar(50) DEFAULT 'digital',
  `file_url` text,
  `qty` int(11) DEFAULT '1',
  `designer_id` varchar(50) DEFAULT NULL,
  `designer_name` varchar(100) DEFAULT NULL,
  `operator_id` varchar(50) DEFAULT NULL,
  `operator_name` varchar(100) DEFAULT NULL,
  `started_at` datetime DEFAULT NULL,
  `finished_at` datetime DEFAULT NULL,
  `dp_amount` decimal(15, 2) DEFAULT '0.00',
  `is_paid` tinyint(1) DEFAULT '0',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `denda_batal` decimal(15, 2) DEFAULT '0.00',
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Digital Printing tasks (formerly from localStorage)';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: employee_loans
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `employee_loans` (
  `id` varchar(50) NOT NULL,
  `employee_id` varchar(50) DEFAULT NULL,
  `amount` decimal(15, 2) DEFAULT NULL,
  `remaining_amount` decimal(15, 2) DEFAULT NULL,
  `date` date DEFAULT NULL,
  `description` text,
  `status` varchar(50) DEFAULT 'unpaid',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: employees
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `employees` (
  `id` varchar(50) NOT NULL,
  `user_id` varchar(50) DEFAULT NULL,
  `name` varchar(100) DEFAULT NULL,
  `nik` varchar(50) DEFAULT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `address` text,
  `position` varchar(100) DEFAULT NULL,
  `salary_type` varchar(50) DEFAULT 'monthly',
  `base_salary` decimal(15, 2) DEFAULT '0.00',
  `hourly_rate` decimal(15, 2) DEFAULT '0.00',
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: expenses
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `expenses` (
  `id` varchar(50) NOT NULL,
  `kategori` varchar(80) NOT NULL COMMENT 'Listrik, Gaji, Sewa, Pembelian Bahan, dll.',
  `nominal` int(11) NOT NULL DEFAULT '0',
  `tanggal` date NOT NULL,
  `keterangan` text,
  `bukti_foto` varchar(500) DEFAULT NULL COMMENT 'Path / URL foto struk/bukti',
  `requested_by` varchar(50) DEFAULT NULL COMMENT 'User yang mengajukan pengeluaran',
  `status_approval` enum('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  `approved_by` varchar(50) DEFAULT NULL COMMENT 'Owner / admin yang menyetujui',
  `approved_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_exp_requester` (`requested_by`),
  KEY `fk_exp_approver` (`approved_by`),
  CONSTRAINT `fk_exp_approver` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `fk_exp_requester` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Pengeluaran operasional dengan approval';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: fotocopy_prices
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fotocopy_prices` (
  `id` varchar(50) NOT NULL,
  `paper` enum('HVS A4', 'HVS F4', 'HVS A3') NOT NULL,
  `color` enum('bw', 'color') NOT NULL,
  `side` enum('1', '2') NOT NULL,
  `price` int(11) NOT NULL,
  `label` varchar(100) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: handovers
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `handovers` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `transaction_id` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `invoice_no` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `customer_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `receiver_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `receiver_phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `handover_date` datetime DEFAULT CURRENT_TIMESTAMP,
  `handover_by` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB AUTO_INCREMENT = 3 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: material_movements
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `material_movements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `material_id` varchar(50) NOT NULL,
  `tipe` enum('masuk', 'keluar', 'penyesuaian') NOT NULL,
  `jumlah` decimal(10, 2) NOT NULL COMMENT 'Selalu positif; tipe menentukan arah',
  `satuan` varchar(20) NOT NULL,
  `referensi` varchar(100) DEFAULT NULL COMMENT 'order_item_id atau nomor pembelian bahan',
  `catatan` text,
  `user_id` varchar(50) DEFAULT NULL,
  `tanggal` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_mm_material` (`material_id`),
  KEY `fk_mm_user` (`user_id`),
  CONSTRAINT `fk_mm_material` FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_mm_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Mutasi / riwayat stok bahan cetak';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: materials
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `materials` (
  `id` varchar(50) NOT NULL,
  `barcode` varchar(50) DEFAULT NULL,
  `nama_bahan` varchar(100) NOT NULL,
  `kategori` varchar(50) NOT NULL DEFAULT 'digital',
  `satuan` varchar(50) NOT NULL DEFAULT 'm2',
  `harga_modal` int(11) NOT NULL DEFAULT '0' COMMENT 'Harga pokok / modal per satuan (Rp)',
  `harga_jual` int(11) NOT NULL DEFAULT '0' COMMENT 'Harga jual ke pelanggan per satuan (Rp)',
  `stok_saat_ini` decimal(10, 2) NOT NULL DEFAULT '0.00' COMMENT 'Stok tersedia dalam satuan bahan',
  `stok_minimum` decimal(10, 2) NOT NULL DEFAULT '0.00' COMMENT 'Batas minimum sebelum notifikasi',
  `lokasi_rak` varchar(100) DEFAULT NULL,
  `supplier_id` varchar(50) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `barcode` (`barcode`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Master bahan cetak';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: offset_orders
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `offset_orders` (
  `id` varchar(50) NOT NULL,
  `order_number` varchar(50) NOT NULL,
  `product_id` varchar(50) DEFAULT NULL,
  `customer_id` varchar(50) DEFAULT NULL,
  `qty` int(11) NOT NULL DEFAULT '1',
  `spesifikasi_json` text,
  `total_estimasi_produksi` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `total_biaya_desain` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `grand_total` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `status_order` enum('Pending', 'Printing', 'Finished') NOT NULL DEFAULT 'Pending',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_number` (`order_number`),
  KEY `fk_oo_product` (`product_id`),
  KEY `fk_oo_customer` (`customer_id`),
  CONSTRAINT `fk_oo_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `fk_oo_product` FOREIGN KEY (`product_id`) REFERENCES `offset_products` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Pesanan cetak offset';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: offset_printing
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `offset_printing` (
  `id` varchar(50) NOT NULL,
  `name` varchar(100) DEFAULT NULL,
  `price` decimal(15, 2) DEFAULT '0.00',
  `unit` varchar(20) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: offset_products
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `offset_products` (
  `id` varchar(50) NOT NULL,
  `nama_produk` varchar(100) NOT NULL,
  `deskripsi_singkat` text,
  `harga_base` decimal(10, 2) NOT NULL DEFAULT '0.00',
  `satuan` varchar(20) NOT NULL,
  `is_best_seller` tinyint(1) DEFAULT '0',
  `image_url` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Master Katalog Produk Offset';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: order_items
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` varchar(50) NOT NULL,
  `order_id` varchar(50) NOT NULL,
  `layanan` enum(
  'digital_printing',
  'offset',
  'atk',
  'jilid',
  'fotocopy',
  'jasa_desain',
  'lainnya'
  ) NOT NULL DEFAULT 'digital_printing',
  `nama_item` varchar(150) NOT NULL COMMENT 'Deskripsi singkat: Banner Warung Makan, Stiker Logo, dll.',
  `material_id` varchar(50) DEFAULT NULL COMMENT 'FK ke materials (NULL untuk jasa desain / ATK)',
  `ukuran_p` decimal(8, 2) DEFAULT NULL COMMENT 'Panjang dalam meter (untuk banner/stiker)',
  `ukuran_l` decimal(8, 2) DEFAULT NULL COMMENT 'Lebar dalam meter',
  `luas_total` decimal(10, 4) DEFAULT NULL COMMENT 'Dihitung: p × l (m²)',
  `quantity` int(11) NOT NULL DEFAULT '1',
  `harga_satuan` int(11) NOT NULL DEFAULT '0' COMMENT 'Per m² atau per pcs, sesuai satuan material',
  `subtotal` int(11) NOT NULL DEFAULT '0' COMMENT 'Dihitung: luas_total × harga_satuan × quantity, atau qty × harga',
  `file_desain` varchar(500) DEFAULT NULL COMMENT 'Path / URL file desain pelanggan',
  `catatan` text,
  PRIMARY KEY (`id`),
  KEY `fk_oi_order` (`order_id`),
  KEY `fk_oi_material` (`material_id`),
  CONSTRAINT `fk_oi_material` FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `fk_oi_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Item detail per pesanan';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: orders
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `orders` (
  `id` varchar(50) NOT NULL,
  `order_number` varchar(50) NOT NULL COMMENT 'Nomor cantik: ORD-9021, dsb.',
  `customer_id` varchar(50) DEFAULT NULL,
  `customer_name` varchar(100) NOT NULL DEFAULT 'Umum',
  `user_id` varchar(50) DEFAULT NULL COMMENT 'Kasir / operator yang membuat order',
  `total_harga` int(11) NOT NULL DEFAULT '0',
  `status_pembayaran` enum('belum_bayar', 'dp', 'lunas') NOT NULL DEFAULT 'belum_bayar',
  `dp_amount` int(11) NOT NULL DEFAULT '0',
  `remaining` int(11) NOT NULL DEFAULT '0' COMMENT 'Sisa tagihan = total_harga - dp_amount',
  `metode_pembayaran` enum('tunai', 'transfer', 'qris', 'hutang') DEFAULT NULL,
  `deadline` date DEFAULT NULL,
  `catatan` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_number` (`order_number`),
  KEY `fk_orders_customer` (`customer_id`),
  KEY `fk_orders_user` (`user_id`),
  CONSTRAINT `fk_orders_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Induk pesanan percetakan (multi-item)';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: pricing_logs
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `pricing_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `product_id` varchar(50) NOT NULL,
  `user_id` varchar(50) NOT NULL,
  `payload_sebelum` text,
  `payload_sesudah` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `product_id` (`product_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `pricing_logs_ibfk_1` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `pricing_logs_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: pricing_rules
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `pricing_rules` (
  `id` varchar(50) NOT NULL,
  `product_id` varchar(50) NOT NULL,
  `min_qty` int(11) NOT NULL DEFAULT '0',
  `max_qty` int(11) NOT NULL DEFAULT '0',
  `unit_price` decimal(10, 2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`id`),
  KEY `fk_pr_product` (`product_id`),
  CONSTRAINT `fk_pr_product` FOREIGN KEY (`product_id`) REFERENCES `offset_products` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Harga grosir/berjenjang offset';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: print_orders
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `print_orders` (
  `id` varchar(50) NOT NULL,
  `order_no` varchar(50) NOT NULL,
  `customer_id` varchar(50) DEFAULT NULL,
  `customer_name` varchar(100) NOT NULL,
  `type` varchar(100) NOT NULL,
  `description` text,
  `specs` text,
  `qty` int(11) NOT NULL,
  `unit` varchar(20) DEFAULT 'pcs',
  `total_price` int(11) NOT NULL,
  `dp_amount` int(11) DEFAULT '0',
  `remaining` int(11) DEFAULT '0',
  `shipping_cost` int(11) DEFAULT '0',
  `deadline` date DEFAULT NULL,
  `status` enum(
  'pending',
  'desain',
  'approval',
  'cetak',
  'selesai',
  'diambil',
  'batal'
  ) DEFAULT 'pending',
  `notes` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_no` (`order_no`),
  KEY `customer_id` (`customer_id`),
  CONSTRAINT `print_orders_ibfk_1` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: product_options
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `product_options` (
  `id` varchar(50) NOT NULL,
  `product_id` varchar(50) NOT NULL,
  `kategori_opsi` enum('Ukuran', 'Rangkap', 'Finishing', 'Bahan', 'Lainnya') NOT NULL,
  `label_opsi` varchar(100) NOT NULL,
  `tambahan_biaya` decimal(10, 2) NOT NULL DEFAULT '0.00',
  PRIMARY KEY (`id`),
  KEY `fk_po_product` (`product_id`),
  CONSTRAINT `fk_po_product` FOREIGN KEY (`product_id`) REFERENCES `offset_products` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Variabel spesifikasi produk';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: production_status
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `production_status` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `order_item_id` varchar(50) NOT NULL COMMENT 'Satu item → satu baris progres',
  `status` enum(
  'menunggu',
  'desain',
  'approval',
  'cetak',
  'finishing',
  'siap_diambil',
  'selesai',
  'batal'
  ) NOT NULL DEFAULT 'menunggu',
  `catatan_teknis` text,
  `link_file_desain` varchar(500) DEFAULT NULL COMMENT 'URL file final dari galeri / cloud',
  `foto_sebelum` varchar(500) DEFAULT NULL,
  `foto_sesudah` varchar(500) DEFAULT NULL,
  `operator_id` varchar(50) DEFAULT NULL COMMENT 'Operator yang update status terakhir',
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `order_item_id` (`order_item_id`),
  KEY `fk_ps_operator` (`operator_id`),
  CONSTRAINT `fk_ps_operator` FOREIGN KEY (`operator_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `fk_ps_order_item` FOREIGN KEY (`order_item_id`) REFERENCES `order_items` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB AUTO_INCREMENT = 3 DEFAULT CHARSET = utf8 COMMENT = 'Status produksi per item pesanan';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: products
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `products` (
  `id` varchar(50) NOT NULL,
  `code` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `category_id` varchar(50) DEFAULT NULL,
  `buy_price` int(11) NOT NULL DEFAULT '0',
  `sell_price` int(11) NOT NULL DEFAULT '0',
  `stock` int(11) NOT NULL DEFAULT '0',
  `min_stock` int(11) NOT NULL DEFAULT '0',
  `unit` varchar(20) DEFAULT 'pcs',
  `emoji` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `image` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `category_id` (`category_id`),
  CONSTRAINT `products_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: purchase_items
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `purchase_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `purchase_id` varchar(50) NOT NULL,
  `item_type` enum('product', 'material') NOT NULL,
  `item_id` varchar(50) NOT NULL,
  `item_name` varchar(150) NOT NULL,
  `qty` decimal(10, 2) NOT NULL,
  `unit_cost` int(11) NOT NULL DEFAULT '0',
  `subtotal` int(11) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `fk_purchase_items_parent` (`purchase_id`),
  CONSTRAINT `fk_purchase_items_parent` FOREIGN KEY (`purchase_id`) REFERENCES `purchases` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB AUTO_INCREMENT = 5 DEFAULT CHARSET = utf8 COMMENT = 'Detail item dari transaksi pembelian';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: purchases
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `purchases` (
  `id` varchar(50) NOT NULL,
  `invoice_no` varchar(50) NOT NULL,
  `supplier_id` varchar(50) DEFAULT NULL,
  `supplier_name` varchar(100) NOT NULL DEFAULT 'Umum',
  `date` datetime NOT NULL,
  `total_amount` int(11) NOT NULL DEFAULT '0',
  `payment_status` enum('lunas', 'hutang') NOT NULL DEFAULT 'lunas',
  `notes` text,
  `user_id` varchar(50) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `invoice_no` (`invoice_no`),
  KEY `fk_purchases_user` (`user_id`),
  CONSTRAINT `fk_purchases_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Daftar transaksi barang masuk / pembelian';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: salaries
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `salaries` (
  `id` varchar(50) NOT NULL,
  `employee_id` varchar(50) DEFAULT NULL,
  `period_month` int(11) DEFAULT NULL,
  `period_year` int(11) DEFAULT NULL,
  `base_processing_salary` decimal(15, 2) DEFAULT '0.00',
  `attendance_bonus` decimal(15, 2) DEFAULT '0.00',
  `overtime_pay` decimal(15, 2) DEFAULT '0.00',
  `loan_deduction` decimal(15, 2) DEFAULT '0.00',
  `other_deductions` decimal(15, 2) DEFAULT '0.00',
  `net_salary` decimal(15, 2) DEFAULT '0.00',
  `status` varchar(50) DEFAULT 'draft',
  `paid_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: service_orders
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `service_orders` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `service_no` varchar(50) NOT NULL,
  `customer_id` varchar(50) DEFAULT NULL,
  `customer_name` varchar(100) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `machine_info` varchar(100) NOT NULL,
  `serial_no` varchar(50) DEFAULT NULL,
  `complaint` text NOT NULL,
  `condition_physic` text,
  `diagnosis` text,
  `labor_cost` int(11) DEFAULT '0',
  `dp_amount` decimal(15, 2) DEFAULT '0.00',
  `total_cost` int(11) DEFAULT '0',
  `status` enum(
  'diterima',
  'diagnosa',
  'approval',
  'tunggu_part',
  'pengerjaan',
  'testing',
  'selesai',
  'diambil',
  'batal'
  ) DEFAULT 'diterima',
  `technician_id` varchar(50) DEFAULT NULL,
  `warranty_end` date DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `service_no` (`service_no`),
  KEY `customer_id` (`customer_id`),
  KEY `technician_id` (`technician_id`),
  CONSTRAINT `service_orders_ibfk_1` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `service_orders_ibfk_2` FOREIGN KEY (`technician_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB AUTO_INCREMENT = 2 DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: service_spareparts
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `service_spareparts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `service_order_id` int(11) DEFAULT NULL,
  `name` varchar(100) NOT NULL,
  `qty` int(11) NOT NULL,
  `price` int(11) NOT NULL,
  `product_id` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `service_order_id` (`service_order_id`),
  KEY `fk_sparepart_product` (`product_id`),
  CONSTRAINT `fk_sparepart_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `service_spareparts_ibfk_1` FOREIGN KEY (`service_order_id`) REFERENCES `service_orders` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: settings
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `settings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `key` varchar(100) NOT NULL,
  `value` text,
  PRIMARY KEY (`id`),
  UNIQUE KEY `key` (`key`)
) ENGINE = InnoDB AUTO_INCREMENT = 58 DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: spk
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `spk` (
  `id` varchar(50) NOT NULL,
  `spk_number` varchar(50) NOT NULL,
  `customer_id` varchar(50) DEFAULT NULL,
  `customer_name` varchar(150) NOT NULL,
  `customer_phone` varchar(30) DEFAULT NULL,
  `customer_company` varchar(150) DEFAULT NULL,
  `product_name` varchar(200) NOT NULL,
  `product_qty` int(11) NOT NULL DEFAULT '1',
  `product_unit` varchar(30) NOT NULL DEFAULT 'pcs',
  `kategori` varchar(50) DEFAULT 'Cetak Offset',
  `specs_material` text,
  `specs_finishing` text,
  `specs_notes` text,
  `biaya_cetak` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `biaya_material` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `biaya_finishing` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `biaya_desain` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `biaya_lainnya` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `total_biaya` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `dp_amount` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `sisa_tagihan` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `status` enum(
  'Menunggu Antrian',
  'Dalam Proses Cetak',
  'Finishing',
  'Quality Control',
  'Selesai',
  'Siap Diambil',
  'Diambil',
  'Batal'
  ) DEFAULT 'Menunggu Antrian',
  `priority` enum('Rendah', 'Normal', 'Tinggi', 'Urgent') NOT NULL DEFAULT 'Normal',
  `assigned_to` varchar(50) DEFAULT NULL,
  `deadline` datetime DEFAULT NULL,
  `completed_at` datetime DEFAULT NULL,
  `created_by` varchar(50) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `offset_order_id` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `spk_number` (`spk_number`),
  KEY `fk_spk_customer` (`customer_id`),
  KEY `fk_spk_assigned` (`assigned_to`),
  KEY `fk_spk_created` (`created_by`),
  CONSTRAINT `fk_spk_assigned` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `fk_spk_created` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `fk_spk_customer` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Master Surat Perintah Kerja';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: spk_handovers
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `spk_handovers` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `spk_id` varchar(50) NOT NULL,
  `received_by_name` varchar(150) NOT NULL,
  `received_by_phone` varchar(30) DEFAULT NULL,
  `signature_data` longtext,
  `photo_evidence` text,
  `notes` text,
  `handed_by` varchar(50) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_spkho_spk` (`spk_id`),
  KEY `fk_spkho_user` (`handed_by`),
  CONSTRAINT `fk_spkho_spk` FOREIGN KEY (`spk_id`) REFERENCES `spk` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_spkho_user` FOREIGN KEY (`handed_by`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Bukti serah terima barang';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: spk_logs
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `spk_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `spk_id` varchar(50) NOT NULL,
  `user_id` varchar(50) DEFAULT NULL,
  `action` varchar(100) NOT NULL,
  `description` text,
  `old_value` varchar(100) DEFAULT NULL,
  `new_value` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_spklog_spk` (`spk_id`),
  KEY `fk_spklog_user` (`user_id`),
  CONSTRAINT `fk_spklog_spk` FOREIGN KEY (`spk_id`) REFERENCES `spk` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_spklog_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Log aktivitas produksi SPK';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: spk_payments
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `spk_payments` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `spk_id` varchar(50) NOT NULL,
  `payment_type` enum('DP', 'Pelunasan') NOT NULL DEFAULT 'Pelunasan',
  `method` enum('Tunai', 'QRIS', 'Transfer') NOT NULL DEFAULT 'Tunai',
  `amount` decimal(12, 2) NOT NULL DEFAULT '0.00',
  `bank_ref` varchar(100) DEFAULT NULL,
  `status` enum('Pending', 'Berhasil', 'Gagal') NOT NULL DEFAULT 'Berhasil',
  `paid_by` varchar(50) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_spkpay_spk` (`spk_id`),
  KEY `fk_spkpay_user` (`paid_by`),
  CONSTRAINT `fk_spkpay_spk` FOREIGN KEY (`spk_id`) REFERENCES `spk` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_spkpay_user` FOREIGN KEY (`paid_by`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8 COMMENT = 'Riwayat pembayaran SPK';

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: stock_movements
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `stock_movements` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `product_id` varchar(50) NOT NULL,
  `type` enum('in', 'out', 'adjust') NOT NULL,
  `qty` int(11) NOT NULL,
  `date` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `reference` varchar(100) DEFAULT NULL,
  `notes` text,
  PRIMARY KEY (`id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `stock_movements_ibfk_1` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB AUTO_INCREMENT = 5 DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: suppliers
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `contact_person` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` text COLLATE utf8mb4_unicode_ci,
  `notes` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: tiered_pricing_rules
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `tiered_pricing_rules` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `product_id` varchar(50) NOT NULL,
  `min_kuantitas` int(11) NOT NULL,
  `max_kuantitas` int(11) DEFAULT NULL,
  `diskon_persen` decimal(5, 2) DEFAULT '0.00',
  `harga_per_unit_akhir` decimal(10, 2) NOT NULL,
  `urutan_tier` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `tiered_pricing_rules_ibfk_1` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB AUTO_INCREMENT = 7 DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: transaction_details
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `transaction_details` (
  `id` varchar(50) NOT NULL,
  `transaction_id` varchar(50) NOT NULL,
  `product_id` varchar(50) DEFAULT NULL,
  `name` varchar(100) NOT NULL,
  `qty` int(11) NOT NULL,
  `price` int(11) NOT NULL,
  `subtotal` int(11) NOT NULL,
  `discount` int(11) DEFAULT '0',
  `note` text,
  PRIMARY KEY (`id`),
  KEY `transaction_id` (`transaction_id`),
  KEY `product_id` (`product_id`),
  CONSTRAINT `transaction_details_ibfk_1` FOREIGN KEY (`transaction_id`) REFERENCES `transactions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `transaction_details_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: transactions
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `transactions` (
  `id` varchar(50) NOT NULL,
  `invoice_no` varchar(50) NOT NULL,
  `date` datetime NOT NULL,
  `customer_id` varchar(50) DEFAULT NULL,
  `customer_name` varchar(100) DEFAULT 'Umum',
  `customer_wa` varchar(20) DEFAULT NULL,
  `user_id` varchar(50) DEFAULT NULL,
  `user_name` varchar(100) DEFAULT NULL,
  `type` varchar(50) DEFAULT 'sale',
  `subtotal` int(11) NOT NULL,
  `discount` int(11) DEFAULT '0',
  `tax_amount` int(11) DEFAULT '0',
  `total` int(11) NOT NULL,
  `paid` int(11) DEFAULT '0',
  `change_amount` int(11) DEFAULT '0',
  `payment_type` varchar(50) DEFAULT 'tunai',
  `status` varchar(50) DEFAULT 'unpaid',
  `notes` text,
  PRIMARY KEY (`id`),
  UNIQUE KEY `invoice_no` (`invoice_no`),
  KEY `customer_id` (`customer_id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `transactions_ibfk_1` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE
  SET
  NULL,
  CONSTRAINT `transactions_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE
  SET
  NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: users
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `users` (
  `id` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('admin', 'kasir', 'operator', 'teknisi', 'desainer') NOT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8;

# ------------------------------------------------------------
# SCHEMA DUMP FOR TABLE: wa_config
# ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `wa_config` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `config_key` varchar(100) NOT NULL,
  `config_value` text,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `config_key` (`config_key`)
) ENGINE = InnoDB AUTO_INCREMENT = 8 DEFAULT CHARSET = utf8 COMMENT = 'Konfigurasi API WhatsApp';

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: activity_log
# ------------------------------------------------------------

INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    1,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-09 07:24:26'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    2,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-09 17:35:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    3,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-09 17:48:17'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    4,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-09 21:08:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    5,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 00:52:07'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    6,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 12:32:23'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    7,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-9177 ditugaskan ke Andi Desainer',
    NULL,
    '2026-03-10 12:40:10'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    8,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 12:41:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    9,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 12:47:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    10,
    'des001',
    'Andi Desainer',
    'Mulai Desain',
    NULL,
    'Operator mulai mengerjakan pesanan ORD-9177',
    NULL,
    '2026-03-10 12:47:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    11,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 12:55:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    12,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 12:59:40'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    13,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-8330 ditugaskan ke Budi Desainer',
    NULL,
    '2026-03-10 13:40:09'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    14,
    'u3',
    'Operator Cetak',
    'login',
    NULL,
    'Login sebagai operator',
    NULL,
    '2026-03-10 13:45:52'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    15,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 13:46:09'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    16,
    'u4',
    'Teknisi Abadi',
    'login',
    NULL,
    'Login sebagai teknisi',
    NULL,
    '2026-03-10 13:46:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    17,
    'u2',
    'Kasir Depan',
    'login',
    NULL,
    'Login sebagai kasir',
    NULL,
    '2026-03-10 13:46:35'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    18,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 13:46:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    19,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 13:57:43'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    20,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 13:57:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    21,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 13:57:59'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    22,
    'des001',
    'Andi Desainer',
    'Selesai Desain',
    NULL,
    'Operator menyelesaikan desain pesanan ORD-9177',
    NULL,
    '2026-03-10 13:58:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    23,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 13:58:19'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    24,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 13:58:22'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    25,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 13:58:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    26,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 13:58:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    27,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-6334 ditugaskan ke Andi Desainer',
    NULL,
    '2026-03-10 13:59:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    28,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 13:59:07'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    29,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 13:59:19'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    30,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 14:11:33'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    31,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 14:27:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    32,
    'des001',
    'Andi Desainer',
    'Mulai Desain',
    NULL,
    'Operator mulai mengerjakan pesanan ORD-6334',
    NULL,
    '2026-03-10 14:27:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    33,
    'des001',
    'Andi Desainer',
    'Selesai Desain',
    NULL,
    'Operator menyelesaikan desain pesanan ORD-6334',
    NULL,
    '2026-03-10 14:27:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    34,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 14:28:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    35,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 14:39:49'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    36,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-2966 ditugaskan ke Andi Desainer',
    NULL,
    '2026-03-10 14:43:45'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    37,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-10 14:44:29'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    38,
    'des001',
    'Andi Desainer',
    'Mulai Desain',
    NULL,
    'Operator mulai mengerjakan pesanan ORD-2966',
    NULL,
    '2026-03-10 14:45:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    39,
    'des001',
    'Andi Desainer',
    'Selesai Desain',
    NULL,
    'Operator menyelesaikan desain pesanan ORD-2966',
    NULL,
    '2026-03-10 14:45:57'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    40,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-10 14:46:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    41,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-11 11:16:32'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    42,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-8287 ditugaskan ke Andi Desainer',
    NULL,
    '2026-03-11 11:23:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    43,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-11 11:23:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    44,
    'des001',
    'Andi Desainer',
    'Mulai Desain',
    NULL,
    'Operator mulai mengerjakan pesanan ORD-8287',
    NULL,
    '2026-03-11 11:24:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    45,
    'des001',
    'Andi Desainer',
    'Selesai Desain',
    NULL,
    'Operator menyelesaikan desain pesanan ORD-8287',
    NULL,
    '2026-03-11 11:24:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    46,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-11 11:24:12'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    47,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-3511 ditugaskan ke Supri',
    NULL,
    '2026-03-11 11:41:24'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    48,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-11 11:41:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    49,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-11 11:41:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    50,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-11 11:43:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    51,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-11 11:43:16'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    52,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-11 11:47:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    53,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-11 11:52:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    54,
    'des1773155248207',
    'Supri',
    'Mulai Desain',
    NULL,
    'Operator mulai mengerjakan pesanan ORD-3511',
    NULL,
    '2026-03-11 11:53:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    55,
    'des1773155248207',
    'Supri',
    'Selesai Desain',
    NULL,
    'Operator menyelesaikan desain pesanan ORD-3511',
    NULL,
    '2026-03-11 11:53:23'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    56,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-11 11:53:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    57,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-6955 ditugaskan ke Andi Desainer',
    NULL,
    '2026-03-11 12:09:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    58,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-11 12:11:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    59,
    'des001',
    'Andi Desainer',
    'Mulai Desain',
    NULL,
    'Operator mulai mengerjakan pesanan ORD-6955',
    NULL,
    '2026-03-11 12:11:51'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    60,
    'des001',
    'Andi Desainer',
    'Selesai Desain',
    NULL,
    'Operator menyelesaikan desain pesanan ORD-6955',
    NULL,
    '2026-03-11 12:11:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    61,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-11 12:12:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    62,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-13 16:50:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    63,
    'u2',
    'Kasir Depan',
    'login',
    NULL,
    'Login sebagai kasir',
    NULL,
    '2026-03-13 17:09:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    64,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-13 18:35:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    65,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-2768 ditugaskan ke Andi Desainer',
    NULL,
    '2026-03-14 01:48:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    66,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-14 02:34:24'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    67,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 02:35:22'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    68,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 07:18:43'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    69,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 07:33:35'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    70,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 07:35:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    71,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 07:36:26'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    72,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 07:48:12'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    73,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 07:53:21'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    74,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-14 07:54:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    75,
    'u4',
    'Teknisi Abadi',
    'login',
    NULL,
    'Login sebagai teknisi',
    NULL,
    '2026-03-14 07:56:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    76,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 07:56:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    77,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 08:52:07'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    78,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 09:14:00'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    79,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 09:37:04'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    80,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 09:54:22'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    81,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 11:15:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    82,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 11:25:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    83,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 11:26:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    84,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 11:29:57'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    85,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 11:42:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    86,
    'u2',
    'Kasir Depan',
    'login',
    NULL,
    'Login sebagai kasir',
    NULL,
    '2026-03-14 11:50:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    87,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 12:01:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    88,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 15:48:21'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    89,
    'u4',
    'Teknisi Abadi',
    'login',
    NULL,
    'Login sebagai teknisi',
    NULL,
    '2026-03-14 15:55:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    90,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 16:16:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    91,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 16:24:16'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    92,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-14 17:08:37'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    93,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 02:45:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    94,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 02:54:04'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    95,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 03:41:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    96,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 08:50:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    97,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 09:16:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    98,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 10:57:33'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    99,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 10:57:41'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    100,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 11:24:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    101,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 11:58:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    102,
    'des002',
    'Budi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-15 12:18:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    103,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 12:19:04'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    104,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 15:35:17'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    105,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 16:39:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    106,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 18:04:37'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    107,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 18:05:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    108,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-15 18:06:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    109,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-4309 ditugaskan ke Supri',
    NULL,
    '2026-03-15 21:46:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    110,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 05:59:12'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    111,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 06:06:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    112,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-16 11:06:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    113,
    'des1773155248207',
    'Supri',
    'Mulai Desain',
    NULL,
    'Operator mulai mengerjakan pesanan ORD-4309',
    NULL,
    '2026-03-16 11:26:27'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    114,
    'des1773155248207',
    'Supri',
    'Selesai Desain',
    NULL,
    'Operator menyelesaikan desain pesanan ORD-4309',
    NULL,
    '2026-03-16 11:26:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    115,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-16 11:58:07'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    116,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-16 12:01:07'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    117,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-16 12:03:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    118,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 12:13:27'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    119,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 12:28:05'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    120,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 12:48:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    121,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 12:54:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    122,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-16 12:54:32'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    123,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-16 12:56:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    124,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 16:51:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    125,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 17:03:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    126,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 17:04:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    127,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-16 17:12:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    128,
    'u2',
    'Kasir Depan',
    'login',
    NULL,
    'Login sebagai kasir',
    NULL,
    '2026-03-16 17:21:10'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    129,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 17:21:27'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    130,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 17:51:29'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    131,
    'des1773155248207',
    'Supri',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-03-16 17:53:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    132,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-16 17:53:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    133,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 00:17:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    134,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 10:48:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    135,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 12:15:59'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    136,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 12:37:45'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    137,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 17:41:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    138,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 17:44:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    139,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 17:50:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    140,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 17:52:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    141,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-17 18:16:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    142,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-18 00:26:19'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    143,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-18 17:39:29'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    144,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-19 14:31:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    145,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-19 15:00:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    146,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-1202 ditugaskan ke Supri',
    NULL,
    '2026-03-21 05:02:00'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    147,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-21 05:07:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    148,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 06:13:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    149,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 06:13:44'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    150,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 06:14:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    151,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 06:19:33'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    152,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 06:25:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    154,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 09:28:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    155,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-2545 (500)',
    NULL,
    '2026-03-22 09:57:45'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    156,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-2987 (500)',
    NULL,
    '2026-03-22 09:58:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    157,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 11:11:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    158,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 11:40:57'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    159,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 12:03:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    160,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-7418 (1000)',
    NULL,
    '2026-03-22 12:50:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    161,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-2152 (1000)',
    NULL,
    '2026-03-22 12:51:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    162,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-22 14:13:17'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    163,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-23 10:06:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    164,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-23 17:01:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    165,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-2871 (50000)',
    NULL,
    '2026-03-24 00:56:32'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    166,
    'u1',
    'Admin Utama',
    'delete_transaction',
    NULL,
    'Hapus & Void TRX t1774313792008',
    NULL,
    '2026-03-24 01:00:33'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    167,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-9614 (3000)',
    NULL,
    '2026-03-24 05:06:40'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    168,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-8700 (6250)',
    NULL,
    '2026-03-24 09:14:33'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    169,
    'u1',
    'Admin Utama',
    'edit_transaction',
    NULL,
    'Edit Transaksi t1774343673551 ',
    NULL,
    '2026-03-24 09:20:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    170,
    'u1',
    'Admin Utama',
    'edit_transaction',
    NULL,
    'Edit Transaksi t1774343673551 ',
    NULL,
    '2026-03-24 09:21:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    171,
    'u1',
    'Admin Utama',
    'edit_transaction',
    NULL,
    'Edit Transaksi t1774343673551 ',
    NULL,
    '2026-03-24 09:21:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    172,
    'u1',
    'Admin Utama',
    'delete_transaction',
    NULL,
    'Hapus & Void TRX t1774343673551',
    NULL,
    '2026-03-24 09:39:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    173,
    'u1',
    'Admin Utama',
    'edit_transaction',
    NULL,
    'Edit Transaksi t1774328800360 ',
    NULL,
    '2026-03-24 17:35:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    174,
    'u1',
    'Admin Utama',
    'edit_transaction',
    NULL,
    'Edit Transaksi t1774328800360 ',
    NULL,
    '2026-03-24 17:40:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    175,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-2662 (1000)',
    NULL,
    '2026-03-24 17:44:37'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    176,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-9586 (1000)',
    NULL,
    '2026-03-24 17:55:22'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    177,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-4246 (6250)',
    NULL,
    '2026-03-25 01:22:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    178,
    'u1',
    'Admin Utama',
    'delete_transaction',
    NULL,
    'Hapus & Void TRX t1774401740124',
    NULL,
    '2026-03-25 01:30:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    179,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-6443 (1000)',
    NULL,
    '2026-03-25 05:23:00'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    180,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-9989 (6250)',
    NULL,
    '2026-03-25 09:55:02'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    181,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-1505 (7500)',
    NULL,
    '2026-03-25 11:33:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    182,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-31 15:34:12'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    183,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-03-31 15:37:35'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    184,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202603-8009 (750)',
    NULL,
    '2026-03-31 15:37:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    185,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-01 15:27:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    186,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-01 15:35:44'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    187,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-01 15:39:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    188,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-1522 (750)',
    NULL,
    '2026-04-01 15:41:29'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    189,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-3417 (1000)',
    NULL,
    '2026-04-01 15:42:04'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    190,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-02 09:21:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    191,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-02 09:31:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    192,
    'u2',
    'Kasir Depan',
    'login',
    NULL,
    'Login sebagai kasir',
    NULL,
    '2026-04-02 09:32:16'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    193,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-02 09:36:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    194,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-4887 (5500)',
    NULL,
    '2026-04-02 10:02:23'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    195,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-8791 (15000)',
    NULL,
    '2026-04-02 10:15:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    196,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-02 10:43:40'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    197,
    'des001',
    'Andi Desainer',
    'login',
    NULL,
    'Login sebagai desainer',
    NULL,
    '2026-04-02 10:44:41'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    198,
    'des001',
    'Andi Desainer',
    'Mulai Desain',
    NULL,
    'Operator mulai mengerjakan pesanan ORD-2768',
    NULL,
    '2026-04-02 10:44:57'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    199,
    'des001',
    'Andi Desainer',
    'Selesai Desain',
    NULL,
    'Operator menyelesaikan desain pesanan ORD-2768',
    NULL,
    '2026-04-02 10:45:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    200,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-02 10:45:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    201,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-4603 (250)',
    NULL,
    '2026-04-02 12:05:27'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    202,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-5961 (500)',
    NULL,
    '2026-04-02 12:23:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    203,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-2863 (250)',
    NULL,
    '2026-04-02 12:23:59'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    204,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-4827 (500)',
    NULL,
    '2026-04-02 12:32:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    205,
    'u1',
    'Admin Utama',
    'add_transaction',
    NULL,
    'Invoice TRX-202604-7178 (250)',
    NULL,
    '2026-04-02 12:38:41'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    206,
    'u1',
    'Admin Utama',
    'delete_transaction',
    NULL,
    'Hapus & Void TRX t1775133521084',
    NULL,
    '2026-04-02 12:51:21'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    207,
    'u1',
    'Admin Utama',
    'delete_transaction',
    NULL,
    'Hapus & Void TRX t1775133128268',
    NULL,
    '2026-04-02 12:51:23'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    208,
    'u1',
    'Admin Utama',
    'delete_transaction',
    NULL,
    'Hapus & Void TRX t1775132639220',
    NULL,
    '2026-04-02 12:51:25'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    209,
    'u1',
    'Admin Utama',
    'delete_transaction',
    NULL,
    'Hapus & Void TRX t1775132591045',
    NULL,
    '2026-04-02 12:51:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    210,
    'u1',
    'Admin Utama',
    'delete_transaction',
    NULL,
    'Hapus & Void TRX t1775131527142',
    NULL,
    '2026-04-02 12:51:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    211,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-02 13:05:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    212,
    'u1',
    'Admin Utama',
    'login',
    NULL,
    'Login sebagai admin',
    NULL,
    '2026-04-09 11:10:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    213,
    'u1',
    'Admin Utama',
    'RESTORE_DB',
    'System',
    'Memulihkan database MySQL',
    '::1',
    '2026-05-18 20:49:00'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    214,
    'u1',
    'Admin Utama',
    'ACTIVATE_LICENSE',
    'License',
    'Aktivasi produk untuk Abadi Jaya Copier',
    '::1',
    '2026-05-18 20:49:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    215,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-05-21 16:57:25'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    216,
    'u1',
    'Admin Utama',
    'CREATE_CUSTOMER',
    'KPRI  LEMBEYAN',
    'Tambah pelanggan: KPRI  LEMBEYAN',
    '::1',
    '2026-05-21 17:02:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    217,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'CETAK ID CARD',
    'Tambah produk: CETAK ID CARD (PRD-MPFBRITS)',
    '::1',
    '2026-05-21 17:05:21'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    218,
    'u1',
    'Admin Utama',
    'UPDATE_PRODUCT',
    'CETAK ID CARD',
    'Update produk: CETAK ID CARD',
    '::1',
    '2026-05-21 17:05:52'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    219,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202605-5898 total 1584000',
    '::1',
    '2026-05-21 17:06:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    220,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-05-21 17:07:25'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    221,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202605-3936 total 21250',
    '::1',
    '2026-05-21 17:09:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    222,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202604-8791: 0 via tunai',
    '::1',
    '2026-05-21 17:24:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    223,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202604-4887: 0 via tunai',
    '::1',
    '2026-05-21 17:24:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    224,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202604-3417: 0 via tunai',
    '::1',
    '2026-05-21 17:24:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    225,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202604-1522: 0 via tunai',
    '::1',
    '2026-05-21 17:24:44'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    226,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-8009: 0 via tunai',
    '::1',
    '2026-05-21 17:24:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    227,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-1505: -500 via tunai',
    '::1',
    '2026-05-21 17:24:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    228,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-9989: 0 via tunai',
    '::1',
    '2026-05-21 17:24:49'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    229,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-6443: 0 via tunai',
    '::1',
    '2026-05-21 17:24:51'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    230,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-2545: -500 via tunai',
    '::1',
    '2026-05-21 17:24:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    231,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-2987: -500 via tunai',
    '::1',
    '2026-05-21 17:24:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    232,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-7418: 0 via tunai',
    '::1',
    '2026-05-21 17:24:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    233,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-2152: 0 via tunai',
    '::1',
    '2026-05-21 17:24:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    234,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-2662: 0 via tunai',
    '::1',
    '2026-05-21 17:25:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    235,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202603-9586: 0 via tunai',
    '::1',
    '2026-05-21 17:25:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    236,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-05-22 19:15:21'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    237,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-05-22 19:15:52'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    238,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-05-25 21:46:22'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    239,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-06-05 11:48:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    240,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-1953 total 5000',
    '::1',
    '2026-06-05 11:54:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    241,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::ffff:127.0.0.1',
    NULL,
    '2026-06-05 12:22:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    242,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202605-5898: 584000 via tunai',
    '::ffff:127.0.0.1',
    '2026-06-05 12:24:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    243,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::ffff:127.0.0.1',
    NULL,
    '2026-06-05 12:31:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    244,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::ffff:127.0.0.1',
    '2026-06-05 13:16:27'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    245,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::ffff:127.0.0.1',
    '2026-06-05 13:23:09'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    246,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'Gantungan Kunci',
    'Tambah produk: Gantungan Kunci (PRD-MQ29DUZ3)',
    '::1',
    '2026-06-06 18:17:26'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    247,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-4394 total 10000',
    '::1',
    '2026-06-06 18:18:02'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    248,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::ffff:100.100.30.7',
    NULL,
    '2026-06-07 00:28:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    249,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::ffff:100.100.30.17',
    NULL,
    '2026-06-07 00:29:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    250,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-2685 total 1750',
    '::1',
    '2026-06-07 06:41:21'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    251,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-8389 total 18750',
    '::1',
    '2026-06-07 11:37:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    252,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-6437 total 3500',
    '::1',
    '2026-06-08 22:34:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    253,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-06-15 09:20:10'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    254,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'PIGORA 10 R (20X30)',
    'Tambah produk: PIGORA 10 R (20X30) (PRD-MQEL7TKG)',
    '::1',
    '2026-06-15 09:21:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    255,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-6375 total 18750',
    '::1',
    '2026-06-16 14:48:21'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    256,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-16 14:49:12'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    257,
    'u1',
    'Admin Utama',
    'CREATE_CUSTOMER',
    'MBAK ERNA PAUD',
    'Tambah pelanggan: MBAK ERNA PAUD',
    '::1',
    '2026-06-16 14:50:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    258,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-8675 total 97500',
    '::1',
    '2026-06-16 14:51:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    259,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202606-4394: 10000 via tunai',
    '::1',
    '2026-06-16 14:51:32'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    260,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202606-2685: 1750 via tunai',
    '::1',
    '2026-06-16 14:51:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    261,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202606-8389: 18750 via tunai',
    '::1',
    '2026-06-16 14:51:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    262,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-16 14:53:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    263,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-16 15:05:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    264,
    'u1',
    'Admin Utama',
    'CREATE_CUSTOMER',
    'ENI SULISTIANA PAUD',
    'Tambah pelanggan: ENI SULISTIANA PAUD',
    '::1',
    '2026-06-16 15:26:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    265,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-2662 total 67500',
    '::1',
    '2026-06-16 15:26:52'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    266,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-16 15:30:17'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    267,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-16 15:30:25'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    268,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-16 15:30:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    269,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-2766 total 15000',
    '::1',
    '2026-06-16 15:31:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    270,
    'u1',
    'Admin Utama',
    'CREATE_CUSTOMER',
    'ANJAR PAUD',
    'Tambah pelanggan: ANJAR PAUD',
    '::1',
    '2026-06-16 15:34:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    271,
    'u1',
    'Admin Utama',
    'UPDATE_CUSTOMER',
    'ENI SULISTIANA TK',
    'Update pelanggan: ENI SULISTIANA TK',
    '::1',
    '2026-06-16 15:34:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    272,
    'u1',
    'Admin Utama',
    'UPDATE_CUSTOMER',
    'MBAK ERNA TK',
    'Update pelanggan: MBAK ERNA TK',
    '::1',
    '2026-06-16 15:35:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    273,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-16 15:35:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    274,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-16 15:41:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    275,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202606-8675: 97500 via tunai',
    '::1',
    '2026-06-18 13:05:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    276,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202606-2662: 67500 via tunai',
    '::1',
    '2026-06-18 13:05:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    277,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202606-2766: 15000 via tunai',
    '::1',
    '2026-06-18 13:05:09'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    278,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-06-22 13:38:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    279,
    'u1',
    'Admin Utama',
    'CREATE_CUSTOMER',
    'SDN KEDIREN 2',
    'Tambah pelanggan: SDN KEDIREN 2',
    '::1',
    '2026-06-22 13:52:21'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    280,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-2172 total 62500',
    '::1',
    '2026-06-22 14:41:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    281,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'KERTAS COVER BC PUTIH ',
    'Tambah produk: KERTAS COVER BC PUTIH  (PRD-MQPX82FU)',
    '::1',
    '2026-06-23 07:43:29'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    282,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-23 07:58:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    283,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'AMPLOP PAPERLINE 90 PPS',
    'Tambah produk: AMPLOP PAPERLINE 90 PPS (8991389247013)',
    '::1',
    '2026-06-23 08:05:00'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    284,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-23 08:12:04'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    285,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-23 08:12:45'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    286,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-23 08:21:52'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    287,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-23 08:22:07'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    288,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-23 08:23:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    289,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-7176 total 161000',
    '::1',
    '2026-06-23 08:25:43'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    290,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1782114113077',
    '::1',
    '2026-06-23 08:25:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    291,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202606-7176: 161000 via tunai',
    '::1',
    '2026-06-23 08:34:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    292,
    'u1',
    'Admin Utama',
    'UPDATE_CUSTOMER',
    'SDN KEDIREN 2',
    'Update pelanggan: SDN KEDIREN 2',
    '::1',
    '2026-06-23 08:43:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    293,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::ffff:127.0.0.1',
    NULL,
    '2026-06-23 12:45:57'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    294,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-24 23:04:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    295,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-7201 total 38000',
    '::1',
    '2026-06-24 23:07:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    296,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::ffff:127.0.0.1',
    NULL,
    '2026-06-24 23:18:05'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    297,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-27 08:33:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    298,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-27 08:33:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    299,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-27 08:34:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    300,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-27 08:34:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    301,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-27 08:34:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    302,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-27 08:36:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    303,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-7234 total 5000',
    '::1',
    '2026-06-27 08:39:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    304,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-3872 total 5000',
    '::1',
    '2026-06-27 09:10:51'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    305,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-9510 total 5000',
    '::1',
    '2026-06-27 09:43:45'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    306,
    'u1',
    'Admin Utama',
    'edit_transaction',
    'Transaction',
    'Edit TRX t1782528225772',
    '::1',
    '2026-06-27 12:10:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    307,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202606-9510: 5500 via tunai',
    '::1',
    '2026-06-27 17:21:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    308,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-2080 total 5000',
    '::1',
    '2026-06-27 17:39:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    309,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-3255 total 5000',
    '::1',
    '2026-06-28 07:20:33'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    310,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1782606033784',
    '::ffff:127.0.0.1',
    '2026-06-28 07:25:37'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    311,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-3270 total 5000',
    '::ffff:127.0.0.1',
    '2026-06-28 07:25:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    312,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1782606355203',
    '::ffff:127.0.0.1',
    '2026-06-28 07:25:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    313,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-5717 total 5000',
    '::ffff:127.0.0.1',
    '2026-06-28 07:26:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    314,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1782606363493',
    '::ffff:127.0.0.1',
    '2026-06-28 07:27:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    315,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-4761 total 6250',
    '::ffff:127.0.0.1',
    '2026-06-28 07:31:25'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    316,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-06-28 21:43:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    317,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202606-5591 total 12000',
    '::1',
    '2026-06-28 21:44:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    318,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-07-01 16:45:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    319,
    'u1',
    'Admin Utama',
    'CREATE_CUSTOMER',
    'Notaris Mei Herlina',
    'Tambah pelanggan: Notaris Mei Herlina',
    '::1',
    '2026-07-01 16:46:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    320,
    'u1',
    'Admin Utama',
    'CREATE_SERVICE',
    'Notaris Mei Herlina',
    'Terima service baru: SRV-202607-0001 (Bizhub 164)',
    '::1',
    '2026-07-01 16:47:10'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    321,
    'u1',
    'Admin Utama',
    'UPDATE_SERVICE',
    'Notaris Mei Herlina',
    'Update diagnosa service: SRV-202607-0001',
    '::1',
    '2026-07-01 16:50:25'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    322,
    'u1',
    'Admin Utama',
    'UPDATE_SERVICE',
    'Notaris Mei Herlina',
    'Update diagnosa service: SRV-202607-0001',
    '::1',
    '2026-07-01 16:50:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    323,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-6910 total 6000',
    '::1',
    '2026-07-02 14:05:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    324,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-9878 total 23500',
    '::1',
    '2026-07-07 18:32:22'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    325,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1783423942736',
    '::1',
    '2026-07-07 18:32:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    326,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-3105 total 23500',
    '::1',
    '2026-07-07 18:32:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    327,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-2519 total 76500',
    '::1',
    '2026-07-07 23:22:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    328,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-07-08 17:36:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    329,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-2519: 76500 via tunai',
    '::1',
    '2026-07-08 17:38:17'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    330,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-3105: 23500 via tunai',
    '::1',
    '2026-07-08 17:38:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    331,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'BUKU TULIS BIG BOSS 42',
    'Tambah produk: BUKU TULIS BIG BOSS 42 (PRD-MRBYULZ0)',
    '::1',
    '2026-07-08 17:59:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    332,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'BUKU TULIS BIG BOSS 36',
    'Tambah produk: BUKU TULIS BIG BOSS 36 (PRD-MRBYVZ3E)',
    '::1',
    '2026-07-08 18:01:00'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    333,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'BUKU TULIS SKOLA 50 LBR CAMPUS',
    'Tambah produk: BUKU TULIS SKOLA 50 LBR CAMPUS (PRD-MRBYXUP3)',
    '::1',
    '2026-07-08 18:02:27'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    334,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'BUKU TULIS SIDU 58 ',
    'Tambah produk: BUKU TULIS SIDU 58  (PRD-MRBYYQ62)',
    '::1',
    '2026-07-08 18:03:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    335,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'BUKU TILIS SIDU 32 LBR',
    'Tambah produk: BUKU TILIS SIDU 32 LBR (PRD-MRBYZJBY)',
    '::1',
    '2026-07-08 18:03:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    336,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-2568 total 235000',
    '::1',
    '2026-07-08 18:15:57'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    337,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1783509357861',
    '::1',
    '2026-07-08 22:55:40'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    338,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-3638 total 235000',
    '::1',
    '2026-07-08 22:55:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    339,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-7976 total 7250',
    '::1',
    '2026-07-10 21:11:07'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    340,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-9727 total 10000',
    '::1',
    '2026-07-11 18:44:09'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    341,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-6226 total 34000',
    '::1',
    '2026-07-12 19:45:00'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    342,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1783860300758',
    '::1',
    '2026-07-12 19:47:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    343,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-7808 total 36000',
    '::1',
    '2026-07-12 19:48:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    344,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-3963 total 34750',
    '::1',
    '2026-07-13 20:09:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    345,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1783860491605',
    '::1',
    '2026-07-13 20:09:44'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    346,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-4219 total 36000',
    '::1',
    '2026-07-13 20:09:51'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    347,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1783948178844',
    '::1',
    '2026-07-13 20:09:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    348,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-6863 total 70000',
    '::1',
    '2026-07-13 20:40:44'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    349,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1783950044578',
    '::1',
    '2026-07-13 21:06:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    350,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-6186 total 75000',
    '::1',
    '2026-07-13 21:06:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    351,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-7019 total 7000',
    '::1',
    '2026-07-14 18:31:44'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    352,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-8686 total 5000',
    '::1',
    '2026-07-14 18:32:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    353,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-07-15 18:41:35'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    354,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-4832 total 17500',
    '::1',
    '2026-07-15 18:42:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    355,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-2100 total 10500',
    '::1',
    '2026-07-16 21:01:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    356,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-4754 total 68000',
    '::1',
    '2026-07-16 21:32:37'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    357,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-3821 total 11000',
    '::1',
    '2026-07-16 21:34:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    358,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-07-16 21:37:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    359,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-6902 total 101000',
    '::1',
    '2026-07-16 21:42:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    360,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-6926 total 120000',
    '::1',
    '2026-07-16 21:43:51'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    361,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-07-17 06:42:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    362,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-07-17 06:42:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    363,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-6926: 120000 via tunai',
    '::1',
    '2026-07-17 06:45:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    364,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-6902: 101000 via tunai',
    '::1',
    '2026-07-17 06:45:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    365,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-3821: 11000 via tunai',
    '::1',
    '2026-07-17 06:45:40'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    366,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-4754: 68000 via tunai',
    '::1',
    '2026-07-17 06:45:43'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    367,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-7030 total 1000',
    '::1',
    '2026-07-17 19:08:32'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    368,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-07-17 19:09:22'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    369,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-5068 total 24500',
    '::1',
    '2026-07-21 08:21:04'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    370,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-8853 total 30900',
    '::1',
    '2026-07-21 08:23:33'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    371,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-8607 total 4500',
    '::1',
    '2026-07-21 08:53:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    372,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1784597013231',
    '::1',
    '2026-07-21 18:44:52'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    373,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-9170 total 30900',
    '::1',
    '2026-07-21 18:45:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    374,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-9152 total 13700',
    '::1',
    '2026-07-22 06:41:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    375,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-07-22 21:20:07'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    376,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-9955 total 82200',
    '::1',
    '2026-07-22 21:23:41'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    377,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-9152: 13700 via tunai',
    '::1',
    '2026-07-22 21:48:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    378,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-07-31 19:44:05'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    379,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202607-8716 total 20000',
    '::1',
    '2026-07-31 19:45:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    380,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-07-31 21:52:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    381,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-07-31 21:52:40'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    382,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-9955: 82200 via tunai',
    '::1',
    '2026-07-31 21:53:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    383,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202607-5068: 24500 via tunai',
    '::1',
    '2026-07-31 21:53:19'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    384,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-08-14 20:38:23'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    385,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202608-9395 total 12250',
    '::1',
    '2026-08-14 20:40:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    386,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-09-20 22:13:51'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    387,
    'u1',
    'Admin Utama',
    'CREATE_CUSTOMER',
    'BUDI POLISI',
    'Tambah pelanggan: BUDI POLISI',
    '::1',
    '2026-09-20 22:15:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    388,
    'u1',
    'Admin Utama',
    'CREATE_CUSTOMER',
    'FIDA',
    'Tambah pelanggan: FIDA',
    '::1',
    '2026-09-20 22:16:02'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    389,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'ANJAR PAUD',
    'Tambah pesanan cetak: FRONTLITE 440 GR GLOSSY 1,1 M (1x1m) (ORD-885994)',
    '::1',
    '2026-09-20 22:24:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    390,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-3039 total 55000',
    '::1',
    '2026-09-20 22:24:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    391,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'ANJAR PAUD',
    'Tambah pesanan cetak: FRONTLITE 440 GR GLOSSY 1,1 M (1.5x1m) (ORD-927114)',
    '::1',
    '2026-09-20 22:25:27'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    392,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-5680 total 82500',
    '::1',
    '2026-09-20 22:25:27'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    393,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'ANJAR PAUD',
    'Tambah pesanan cetak: Artpaper 230 gr (1x1m) (ORD-255793)',
    '::1',
    '2026-09-20 22:30:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    394,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-6575 total 10000',
    '::1',
    '2026-09-20 22:30:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    395,
    'u1',
    'Admin Utama',
    'Tugaskan Desainer',
    NULL,
    'Pesanan ORD-255793 ditugaskan ke SUPRIYANTO',
    NULL,
    '2026-09-20 22:32:05'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    396,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'N/A',
    'Update data pesanan: ORD-255793',
    '::1',
    '2026-09-20 22:32:05'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    397,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'ANJAR PAUD',
    'Status pesanan ORD-255793 -> qc',
    '::1',
    '2026-09-20 22:32:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    398,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'BUDI POLISI',
    'Update data pesanan: FRONTLITE 440 GR GLOSSY 1,1 M (1.50x1.00m)',
    '::1',
    '2026-09-20 22:33:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    399,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'BUDI POLISI',
    'Update data pesanan: FRONTLITE 440 GR GLOSSY 1,1 M (1.00x1.00m)',
    '::1',
    '2026-09-20 22:33:09'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    400,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'ANJAR PAUD',
    'Status pesanan ORD-255793 -> produksi',
    '::1',
    '2026-09-20 22:33:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    401,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'ANJAR PAUD',
    'Status pesanan ORD-255793 -> cetak',
    '::1',
    '2026-09-20 22:33:23'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    402,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'ANJAR PAUD',
    'Status pesanan ORD-255793 -> produksi',
    '::1',
    '2026-09-20 22:33:25'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    403,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'N/A',
    'Update data pesanan: ORD-255793',
    '::1',
    '2026-09-20 22:33:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    404,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'ANJAR PAUD',
    'Tambah pesanan cetak: Artpaper 230 gr (1x1m) (ORD-458533)',
    '::1',
    '2026-09-20 22:34:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    405,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-3456 total 10000',
    '::1',
    '2026-09-20 22:34:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    406,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'BUDI POLISI',
    'Update data pesanan: Artpaper 230 gr (1.00x1.00m)',
    '::1',
    '2026-09-20 22:34:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    407,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-458533 -> qc',
    '::1',
    '2026-09-20 22:34:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    408,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-927114 -> qc',
    '::1',
    '2026-09-20 22:34:49'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    409,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-885994 -> qc',
    '::1',
    '2026-09-20 22:34:52'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    410,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-458533 -> selesai',
    '::1',
    '2026-09-20 22:35:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    411,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-927114 -> selesai',
    '::1',
    '2026-09-20 22:35:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    412,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-885994 -> selesai',
    '::1',
    '2026-09-20 22:35:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    413,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-458533 -> cetak',
    '::1',
    '2026-09-20 22:35:32'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    414,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-458533 -> produksi',
    '::1',
    '2026-09-20 22:35:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    415,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202609-4700 total 123000',
    '::1',
    '2026-09-20 23:17:26'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    416,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan DP-202609-3039: 55000 via tunai',
    '::1',
    '2026-09-20 23:17:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    417,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan DP-202609-5680: 82500 via tunai',
    '::1',
    '2026-09-20 23:17:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    418,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan DP-202609-6575: 10000 via tunai',
    '::1',
    '2026-09-20 23:17:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    419,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan DP-202609-3456: 10000 via tunai',
    '::1',
    '2026-09-20 23:17:55'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    420,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-09-20 23:19:05'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    421,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-09-20 23:19:24'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    422,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::ffff:127.0.0.1',
    NULL,
    '2026-09-20 23:56:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    423,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'BUDI POLISI',
    'Tambah pesanan cetak: Artpaper 230 gr (10 lembar) (ORD-488225)',
    '::ffff:127.0.0.1',
    '2026-09-20 23:58:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    424,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-9765 total 100000',
    '::ffff:127.0.0.1',
    '2026-09-20 23:58:08'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    425,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'N/A',
    'Update data pesanan: ORD-458533',
    '::ffff:127.0.0.1',
    '2026-09-20 23:59:14'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    426,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-488225 -> qc',
    '::ffff:127.0.0.1',
    '2026-09-20 23:59:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    427,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-488225 -> selesai',
    '::ffff:127.0.0.1',
    '2026-09-20 23:59:23'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    428,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1789921046449',
    '::1',
    '2026-09-21 15:44:48'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    429,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202609-4876 total 125000',
    '::1',
    '2026-09-21 15:46:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    430,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202609-4319 total 320000',
    '::ffff:127.0.0.1',
    '2026-09-21 17:10:45'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    431,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1789985445617',
    '::ffff:127.0.0.1',
    '2026-09-21 17:12:59'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    432,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1789923488464',
    '::ffff:127.0.0.1',
    '2026-09-21 17:13:12'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    433,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'BUDI POLISI',
    'Tambah pesanan cetak: Artpaper 230 gr (10 lembar) (ORD-821544)',
    '::ffff:127.0.0.1',
    '2026-09-21 17:17:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    434,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-9758 total 100000',
    '::ffff:127.0.0.1',
    '2026-09-21 17:17:02'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    435,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'BUDI POLISI',
    'Tambah pesanan cetak: FRONTLITE 440 GR GLOSSY 1,1 M (1.5x1m ×2pcs) (ORD-925895)',
    '::ffff:127.0.0.1',
    '2026-09-21 17:18:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    436,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-8711 total 150000',
    '::ffff:127.0.0.1',
    '2026-09-21 17:18:46'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    437,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'BUDI POLISI',
    'Tambah pesanan cetak: FRONTLITE 440 GR GLOSSY 1,1 M (1.1x1m) (ORD-945964)',
    '::ffff:127.0.0.1',
    '2026-09-21 17:19:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    438,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-7022 total 55000.00000000001',
    '::ffff:127.0.0.1',
    '2026-09-21 17:19:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    439,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'BUDI POLISI',
    'Update data pesanan: FRONTLITE 440 GR GLOSSY 1,1 M (1.50x1.00m)',
    '::ffff:127.0.0.1',
    '2026-09-21 17:20:53'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    440,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'BUDI POLISI',
    'Update data pesanan: FRONTLITE 440 GR GLOSSY 1,1 M (1.50x1.1m)',
    '::ffff:127.0.0.1',
    '2026-09-21 17:22:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    441,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-925895 -> batal',
    '::ffff:127.0.0.1',
    '2026-09-21 17:24:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    442,
    'u1',
    'Admin Utama',
    'CREATE_TASK',
    'BUDI POLISI',
    'Tambah pesanan cetak: FRONTLITE 440 GR GLOSSY 1,1 M (1.5x1.1m ×2pcs) (ORD-360775)',
    '::ffff:127.0.0.1',
    '2026-09-21 17:26:00'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    443,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice DP-202609-9503 total 165000',
    '::ffff:127.0.0.1',
    '2026-09-21 17:26:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    444,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'N/A',
    'Update data pesanan: ORD-885994',
    '::ffff:127.0.0.1',
    '2026-09-21 17:26:35'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    445,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'N/A',
    'Update data pesanan: ORD-927114',
    '::ffff:127.0.0.1',
    '2026-09-21 17:26:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    446,
    'u1',
    'Admin Utama',
    'UPDATE_TASK',
    'N/A',
    'Update data pesanan: ORD-488225',
    '::ffff:127.0.0.1',
    '2026-09-21 17:26:43'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    447,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> qc',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:31'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    448,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-945964 -> cetak',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    449,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-945964 -> finishing',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:39'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    450,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-945964 -> qc',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:42'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    451,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-821544 -> cetak',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:43'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    452,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-821544 -> finishing',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:45'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    453,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-821544 -> qc',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    454,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> selesai',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    455,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-945964 -> selesai',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    456,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-821544 -> selesai',
    '::ffff:127.0.0.1',
    '2026-09-21 17:27:59'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    457,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> qc',
    '::ffff:127.0.0.1',
    '2026-09-21 17:29:06'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    458,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> selesai',
    '::ffff:127.0.0.1',
    '2026-09-21 17:29:11'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    459,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> cetak',
    '::ffff:127.0.0.1',
    '2026-09-21 17:29:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    460,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> finishing',
    '::ffff:127.0.0.1',
    '2026-09-21 17:29:44'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    461,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> qc',
    '::ffff:127.0.0.1',
    '2026-09-21 17:29:47'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    462,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> selesai',
    '::ffff:127.0.0.1',
    '2026-09-21 17:29:50'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    463,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> finishing',
    '::ffff:127.0.0.1',
    '2026-09-21 17:34:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    464,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> qc',
    '::ffff:127.0.0.1',
    '2026-09-21 17:34:03'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    465,
    'u1',
    'Admin Utama',
    'UPDATE_TASK_STATUS',
    'BUDI POLISI',
    'Status pesanan ORD-360775 -> selesai',
    '::ffff:127.0.0.1',
    '2026-09-21 17:34:10'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    466,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1789985926127',
    '::ffff:127.0.0.1',
    '2026-09-21 17:36:24'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    467,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::ffff:127.0.0.1',
    '2026-09-21 19:02:59'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    468,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202609-5916 total 5000',
    '::ffff:127.0.0.1',
    '2026-09-21 19:04:17'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    469,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202609-6627 total 19300',
    '::ffff:127.0.0.1',
    '2026-09-22 00:02:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    470,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-10-07 15:55:10'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    471,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'MAP SNEIL BIG',
    'Tambah produk: MAP SNEIL BIG (PRD-MUXVJD06)',
    '::1',
    '2026-10-07 15:57:15'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    472,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'MAP SNEIL',
    'Tambah produk: MAP SNEIL (PRD-MUXVKB4E)',
    '::1',
    '2026-10-07 15:57:59'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    473,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'KERTAS A4 SINARLINE 75 GR',
    'Tambah produk: KERTAS A4 SINARLINE 75 GR (PRD-MUXVLNGH)',
    '::1',
    '2026-10-07 15:59:02'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    474,
    'u1',
    'Admin Utama',
    'ADD_PURCHASE',
    NULL,
    'Pembelian INV-575220 total Rp 700.000 dari ATLANTIK PONOROGO',
    NULL,
    '2026-10-07 15:59:35'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    475,
    'u1',
    'Admin Utama',
    'ADD_PURCHASE',
    NULL,
    'Pembelian INV-643517 total Rp 1.600.000 dari ATLANTIK PONOROGO',
    NULL,
    '2026-10-07 16:00:43'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    476,
    'u1',
    'Admin Utama',
    'ADD_PURCHASE',
    NULL,
    'Pembelian INV-677065 total Rp 660.000 dari ATLANTIK PONOROGO',
    NULL,
    '2026-10-07 16:01:17'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    477,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202609-6627: 19300 via tunai',
    '::1',
    '2026-10-07 16:01:54'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    478,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan DP-202609-9503: 165000 via tunai',
    '::1',
    '2026-10-07 16:01:56'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    479,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan DP-202609-7022: 55000 via tunai',
    '::1',
    '2026-10-07 16:01:58'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    480,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan DP-202609-9758: 100000 via tunai',
    '::1',
    '2026-10-07 16:02:01'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    481,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202610-9395 total 15500',
    '::1',
    '2026-10-07 21:29:16'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    482,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'Kertas A4 75 Gram',
    'Tambah produk: Kertas A4 75 Gram (PRD-MUYU5NAR)',
    '::1',
    '2026-10-08 08:06:22'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    483,
    'u1',
    'Admin Utama',
    'CREATE_PRODUCT',
    'Kertas F4 75 Gram Natural',
    'Tambah produk: Kertas F4 75 Gram Natural (PRD-MUYU6UQE)',
    '::1',
    '2026-10-08 08:07:18'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    484,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202610-9028 total 30000',
    '::1',
    '2026-10-08 08:29:28'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    485,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-10-19 10:52:13'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    486,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1791422968702',
    '::1',
    '2026-10-19 10:54:05'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    487,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202610-2430 total 30000',
    '::1',
    '2026-10-19 10:54:30'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    488,
    'u1',
    'Admin Utama',
    'UPDATE_PRODUCT',
    'Kertas A4 75 Gram',
    'Update produk: Kertas A4 75 Gram',
    '::1',
    '2026-10-19 10:58:25'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    489,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202610-2871 total 538350',
    '::1',
    '2026-10-19 10:59:20'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    490,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1792382070520',
    '::1',
    '2026-10-19 10:59:34'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    491,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202610-3809 total 33750',
    '::1',
    '2026-10-19 11:00:24'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    492,
    'u1',
    'Admin Utama',
    'delete_transaction',
    'Transaction',
    'Hapus & Void TRX t1792382424075',
    '::1',
    '2026-10-19 11:01:10'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    493,
    'u1',
    'Admin Utama',
    'ADD_TRANSACTION',
    'Transaction',
    'Invoice TRX-202610-7335 total 48750',
    '::1',
    '2026-10-19 11:01:45'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    494,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202610-7335: 48750 via tunai',
    '::1',
    '2026-10-19 14:53:36'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    495,
    'u1',
    'Admin Utama',
    'payment',
    'Transaction',
    'Pelunasan TRX-202610-2871: 538350 via tunai',
    '::1',
    '2026-10-19 14:53:40'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    496,
    'u1',
    'Admin Utama',
    'UPDATE_SETTINGS',
    'System',
    'Update 49 pengaturan sistem',
    '::1',
    '2026-10-19 14:54:38'
  );
INSERT INTO
  `activity_log` (
    `id`,
    `user_id`,
    `user_name`,
    `action`,
    `target`,
    `detail`,
    `ip_address`,
    `timestamp`
  )
VALUES
  (
    497,
    'u1',
    'Admin Utama',
    'LOGIN',
    NULL,
    'Login sukses ke Toko ID: 1 via IP: ::1',
    NULL,
    '2026-11-24 00:03:02'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: attendance
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: cash_flow
# ------------------------------------------------------------

INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1774416180886',
    '2026-03-24',
    'in',
    'Penjualan',
    1000,
    'Penjualan service - TRX-202603-6443',
    't1774416180876',
    '2026-03-25 05:23:00'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1774432502923',
    '2026-03-24',
    'in',
    'Penjualan',
    6250,
    'Penjualan service - TRX-202603-9989',
    't1774432502919',
    '2026-03-25 09:55:02'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1774438411962',
    '2026-03-24',
    'in',
    'Penjualan',
    7500,
    'Penjualan service - TRX-202603-1505',
    't1774438411959',
    '2026-03-25 11:33:31'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1774971468700',
    '2026-03-30',
    'in',
    'Penjualan',
    750,
    'Penjualan service - TRX-202603-8009',
    't1774971468692',
    '2026-03-31 15:37:48'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1775058089943',
    '2026-03-31',
    'in',
    'Penjualan',
    750,
    'Penjualan service - TRX-202604-1522',
    't1775058089937',
    '2026-04-01 15:41:29'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1775058124148',
    '2026-03-31',
    'in',
    'Penjualan',
    1000,
    'Penjualan service - TRX-202604-3417',
    't1775058124133',
    '2026-04-01 15:42:04'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1775124143838',
    '2026-04-01',
    'in',
    'Penjualan',
    5500,
    'Penjualan service - TRX-202604-4887',
    't1775124143835',
    '2026-04-02 10:02:23'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1775124939086',
    '2026-04-01',
    'in',
    'Penjualan',
    15000,
    'Penjualan service - TRX-202604-8791',
    't1775124939081',
    '2026-04-02 10:15:39'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779358153483',
    '2026-05-21',
    'in',
    'Penjualan',
    21250,
    'Penjualan Cetak - TRX-202605-3936',
    't1779358153481',
    '2026-05-21 17:09:13'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359076473',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202604-8791',
    't1775124939081',
    '2026-05-21 17:24:36'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359079410',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202604-4887',
    't1775124143835',
    '2026-05-21 17:24:39'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359082848',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202604-3417',
    't1775058124133',
    '2026-05-21 17:24:42'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359084468',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202604-1522',
    't1775058089937',
    '2026-05-21 17:24:44'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359086796',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202603-8009',
    't1774971468692',
    '2026-05-21 17:24:46'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359088097',
    '2026-05-21',
    'in',
    'Penjualan',
    -500,
    'Pelunasan TRX-202603-1505',
    't1774438411959',
    '2026-05-21 17:24:48'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359089812',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202603-9989',
    't1774432502919',
    '2026-05-21 17:24:49'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359091710',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202603-6443',
    't1774416180876',
    '2026-05-21 17:24:51'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359094074',
    '2026-05-21',
    'in',
    'Penjualan',
    -500,
    'Pelunasan TRX-202603-2545',
    't1774173465448',
    '2026-05-21 17:24:54'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359095460',
    '2026-05-21',
    'in',
    'Penjualan',
    -500,
    'Pelunasan TRX-202603-2987',
    't1774173510749',
    '2026-05-21 17:24:55'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359096974',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202603-7418',
    't1774183855102',
    '2026-05-21 17:24:56'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359098609',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202603-2152',
    't1774183908254',
    '2026-05-21 17:24:58'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359101652',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202603-2662',
    't1774374277322',
    '2026-05-21 17:25:01'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1779359103619',
    '2026-05-21',
    'in',
    'Penjualan',
    0,
    'Pelunasan TRX-202603-9586',
    't1774374922291',
    '2026-05-21 17:25:03'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1780635268895',
    '2026-06-05',
    'in',
    'Penjualan',
    5000,
    'Penjualan Cetak - TRX-202606-1953',
    't1780635268889',
    '2026-06-05 11:54:28'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1780637068601',
    '2026-06-05',
    'in',
    'Penjualan',
    584000,
    'Pelunasan TRX-202605-5898',
    't1779357990460',
    '2026-06-05 12:24:28'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1780932871661',
    '2026-06-08',
    'in',
    'Penjualan',
    3500,
    'Penjualan Cetak - TRX-202606-6437',
    't1780932871652',
    '2026-06-08 22:34:31'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1781596101114',
    '2026-06-16',
    'in',
    'Penjualan',
    18750,
    'Penjualan Cetak - TRX-202606-6375',
    't1781596101102',
    '2026-06-16 14:48:21'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1781596292716',
    '2026-06-16',
    'in',
    'Penjualan',
    10000,
    'Pelunasan TRX-202606-4394',
    't1780744682670',
    '2026-06-16 14:51:32'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1781596294366',
    '2026-06-16',
    'in',
    'Penjualan',
    1750,
    'Pelunasan TRX-202606-2685',
    't1780789281303',
    '2026-06-16 14:51:34'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1781596296032',
    '2026-06-16',
    'in',
    'Penjualan',
    18750,
    'Pelunasan TRX-202606-8389',
    't1780807034360',
    '2026-06-16 14:51:36'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1781762706042',
    '2026-06-18',
    'in',
    'Penjualan',
    97500,
    'Pelunasan TRX-202606-8675',
    't1781596273569',
    '2026-06-18 13:05:06'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1781762708031',
    '2026-06-18',
    'in',
    'Penjualan',
    67500,
    'Pelunasan TRX-202606-2662',
    't1781598412885',
    '2026-06-18 13:05:08'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1781762709740',
    '2026-06-18',
    'in',
    'Penjualan',
    15000,
    'Pelunasan TRX-202606-2766',
    't1781598674817',
    '2026-06-18 13:05:09'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782178486336',
    '2026-06-23',
    'in',
    'Penjualan',
    161000,
    'Pelunasan TRX-202606-7176',
    't1782177943062',
    '2026-06-23 08:34:46'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782317278712',
    '2026-06-24',
    'in',
    'Penjualan',
    38000,
    'Penjualan Cetak - TRX-202606-7201',
    't1782317278705',
    '2026-06-24 23:07:58'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782524386735',
    '2026-06-27',
    'in',
    'Penjualan',
    5000,
    'Penjualan Cetak - TRX-202606-7234',
    't1782524386730',
    '2026-06-27 08:39:46'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782526251177',
    '2026-06-27',
    'in',
    'Penjualan',
    5000,
    'Penjualan Cetak - TRX-202606-3872',
    't1782526251173',
    '2026-06-27 09:10:51'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782555661689',
    '2026-06-27',
    'in',
    'Penjualan',
    5500,
    'Pelunasan TRX-202606-9510',
    't1782528225772',
    '2026-06-27 17:21:01'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782556796536',
    '2026-06-27',
    'in',
    'Penjualan',
    5000,
    'Penjualan Cetak - TRX-202606-2080',
    't1782556796528',
    '2026-06-27 17:39:56'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782606685760',
    '2026-06-28',
    'in',
    'Penjualan',
    6250,
    'Penjualan Cetak - TRX-202606-4761',
    't1782606685755',
    '2026-06-28 07:31:25'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782657853853',
    '2026-06-28',
    'in',
    'Penjualan',
    12000,
    'Penjualan Cetak - TRX-202606-5591',
    't1782657853849',
    '2026-06-28 21:44:13'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1782975955202',
    '2026-07-02',
    'in',
    'Penjualan',
    6000,
    'Penjualan Cetak - TRX-202607-6910',
    't1782975955184',
    '2026-07-02 14:05:55'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1783507097019',
    '2026-07-08',
    'in',
    'Penjualan',
    76500,
    'Pelunasan TRX-202607-2519',
    't1783441351470',
    '2026-07-08 17:38:17'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1783507100800',
    '2026-07-08',
    'in',
    'Penjualan',
    23500,
    'Pelunasan TRX-202607-3105',
    't1783423950012',
    '2026-07-08 17:38:20'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1783526147739',
    '2026-07-08',
    'in',
    'Penjualan',
    235000,
    'Penjualan Cetak - TRX-202607-3638',
    't1783526147736',
    '2026-07-08 22:55:47'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1783692667020',
    '2026-07-10',
    'in',
    'Penjualan',
    7250,
    'Penjualan Cetak - TRX-202607-7976',
    't1783692666976',
    '2026-07-10 21:11:07'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1783770249447',
    '2026-07-11',
    'in',
    'Penjualan',
    10000,
    'Penjualan Cetak - TRX-202607-9727',
    't1783770249426',
    '2026-07-11 18:44:09'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1783948191132',
    '2026-07-13',
    'in',
    'Penjualan',
    36000,
    'Penjualan Cetak - TRX-202607-4219',
    't1783948191131',
    '2026-07-13 20:09:51'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1783951574386',
    '2026-07-13',
    'in',
    'Penjualan',
    75000,
    'Penjualan Cetak - TRX-202607-6186',
    't1783951574383',
    '2026-07-13 21:06:14'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784028704601',
    '2026-07-14',
    'in',
    'Penjualan',
    7000,
    'Penjualan Cetak - TRX-202607-7019',
    't1784028704587',
    '2026-07-14 18:31:44'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784028773090',
    '2026-07-14',
    'in',
    'Penjualan',
    5000,
    'Penjualan Cetak - TRX-202607-8686',
    't1784028773086',
    '2026-07-14 18:32:53'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784115728651',
    '2026-07-15',
    'in',
    'Penjualan',
    17500,
    'Penjualan Cetak - TRX-202607-4832',
    't1784115728632',
    '2026-07-15 18:42:08'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784210518837',
    '2026-07-16',
    'in',
    'Penjualan',
    10500,
    'Penjualan Cetak - TRX-202607-2100',
    't1784210518825',
    '2026-07-16 21:01:58'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784245531398',
    '2026-07-16',
    'in',
    'Penjualan',
    120000,
    'Pelunasan TRX-202607-6926',
    't1784213031513',
    '2026-07-17 06:45:31'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784245536913',
    '2026-07-16',
    'in',
    'Penjualan',
    101000,
    'Pelunasan TRX-202607-6902',
    't1784212975044',
    '2026-07-17 06:45:36'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784245540414',
    '2026-07-16',
    'in',
    'Penjualan',
    11000,
    'Pelunasan TRX-202607-3821',
    't1784212454061',
    '2026-07-17 06:45:40'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784245543332',
    '2026-07-16',
    'in',
    'Penjualan',
    68000,
    'Pelunasan TRX-202607-4754',
    't1784212357166',
    '2026-07-17 06:45:43'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784290112168',
    '2026-07-17',
    'in',
    'Penjualan',
    1000,
    'Penjualan Cetak - TRX-202607-7030',
    't1784290112161',
    '2026-07-17 19:08:32'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784598830769',
    '2026-07-21',
    'in',
    'Penjualan',
    4500,
    'Penjualan Cetak - TRX-202607-8607',
    't1784598830767',
    '2026-07-21 08:53:50'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784634306557',
    '2026-07-21',
    'in',
    'Penjualan',
    30900,
    'Penjualan Cetak - TRX-202607-9170',
    't1784634306549',
    '2026-07-21 18:45:06'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1784731719364',
    '2026-07-22',
    'in',
    'Penjualan',
    13700,
    'Pelunasan TRX-202607-9152',
    't1784677318010',
    '2026-07-22 21:48:39'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1785501947800',
    '2026-07-31',
    'in',
    'Penjualan',
    20000,
    'Penjualan Cetak - TRX-202607-8716',
    't1785501947789',
    '2026-07-31 19:45:47'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1785509595834',
    '2026-07-31',
    'in',
    'Penjualan',
    82200,
    'Pelunasan TRX-202607-9955',
    't1784730221839',
    '2026-07-31 21:53:15'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1785509599735',
    '2026-07-31',
    'in',
    'Penjualan',
    24500,
    'Pelunasan TRX-202607-5068',
    't1784596864021',
    '2026-07-31 21:53:19'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1786714814895',
    '2026-08-14',
    'in',
    'Penjualan',
    12250,
    'Penjualan Cetak - TRX-202608-9395',
    't1786714814890',
    '2026-08-14 20:40:14'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1789921066848',
    '2026-09-20',
    'in',
    'Penjualan',
    55000,
    'Pelunasan DP-202609-3039',
    't1789917886247',
    '2026-09-20 23:17:46'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1789921070431',
    '2026-09-20',
    'in',
    'Penjualan',
    82500,
    'Pelunasan DP-202609-5680',
    't1789917927372',
    '2026-09-20 23:17:50'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1789921073139',
    '2026-09-20',
    'in',
    'Penjualan',
    10000,
    'Pelunasan DP-202609-6575',
    't1789918256040',
    '2026-09-20 23:17:53'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1789921075755',
    '2026-09-20',
    'in',
    'Penjualan',
    10000,
    'Pelunasan DP-202609-3456',
    't1789918458786',
    '2026-09-20 23:17:55'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1789980399232',
    '2026-09-21',
    'in',
    'Penjualan',
    125000,
    'Penjualan Cetak - TRX-202609-4876',
    't1789980399221',
    '2026-09-21 15:46:39'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1789992257101',
    '2026-09-21',
    'in',
    'Penjualan',
    5000,
    'Penjualan Cetak - TRX-202609-5916',
    't1789992257094',
    '2026-09-21 19:04:17'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1791363575227',
    '2026-10-07',
    'out',
    'Pembelian',
    700000,
    'Pembelian ATLANTIK PONOROGO - INV-575220',
    'PURC-F5267E8D-5220',
    '2026-10-07 15:59:35'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1791363643529',
    '2026-10-07',
    'out',
    'Pembelian',
    1600000,
    'Pembelian ATLANTIK PONOROGO - INV-643517',
    'PURC-1A10E73F-3517',
    '2026-10-07 16:00:43'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1791363677067',
    '2026-10-07',
    'out',
    'Pembelian',
    660000,
    'Pembelian ATLANTIK PONOROGO - INV-677065',
    'PURC-28DDCED2-7065',
    '2026-10-07 16:01:17'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1791363714429',
    '2026-10-07',
    'in',
    'Penjualan',
    19300,
    'Pelunasan TRX-202609-6627',
    't1790010140354',
    '2026-10-07 16:01:54'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1791363716872',
    '2026-10-07',
    'in',
    'Penjualan',
    165000,
    'Pelunasan DP-202609-9503',
    't1789986361025',
    '2026-10-07 16:01:56'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1791363718584',
    '2026-10-07',
    'in',
    'Penjualan',
    55000,
    'Pelunasan DP-202609-7022',
    't1789985946207',
    '2026-10-07 16:01:58'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1791363721038',
    '2026-10-07',
    'in',
    'Penjualan',
    100000,
    'Pelunasan DP-202609-9758',
    't1789985822016',
    '2026-10-07 16:02:01'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1791383356260',
    '2026-10-07',
    'in',
    'Penjualan',
    15500,
    'Penjualan Cetak - TRX-202610-9395',
    't1791383356252',
    '2026-10-07 21:29:16'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1792396416869',
    '2026-10-19',
    'in',
    'Penjualan',
    48750,
    'Pelunasan TRX-202610-7335',
    't1792382505137',
    '2026-10-19 14:53:36'
  );
INSERT INTO
  `cash_flow` (
    `id`,
    `date`,
    `type`,
    `category`,
    `amount`,
    `description`,
    `reference_id`,
    `created_at`
  )
VALUES
  (
    'cf1792396420561',
    '2026-10-19',
    'in',
    'Penjualan',
    538350,
    'Pelunasan TRX-202610-2871',
    't1792382360809',
    '2026-10-19 14:53:40'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: categories
# ------------------------------------------------------------

INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('a3--5647', 'A3+', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('amplop-7619', 'AMPLOP', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('atk-1934', 'ATK', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('buku-4277', 'Buku', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('cat-banner', 'Banner & Spanduk', 'atk', '?️');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  (
    'cat-dummy-1',
    'Percetakan Offset',
    'percetakan_supply',
    NULL
  );
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('cat-fotocopy', 'Fotocopy', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('cat-jilid', 'Jilid', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('idcard-1857', 'IDCARD', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('kertas-2867', 'KERTAS', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('pigora-7038', 'PIGORA', 'atk', '?');
INSERT INTO
  `categories` (`id`, `name`, `type`, `emoji`)
VALUES
  ('polpen-4484', 'POLPEN', 'atk', '?');

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: customers
# ------------------------------------------------------------

INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1775132386225',
    'BALAI DESA KEDIREN',
    '085655620979',
    'KEDIREN',
    'walkin',
    'Instansi Desa',
    0,
    0,
    '2026-04-02 12:19:46'
  );
INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1779357723907',
    'KPRI  LEMBEYAN',
    '08133134322',
    'LEMBEYAN',
    'walkin',
    'KOP MART',
    1,
    0,
    '2026-05-21 17:02:03'
  );
INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1781596247440',
    'MBAK ERNA TK',
    '6285895773474',
    'Kediren Rt 02',
    'walkin',
    'TK  Kediren',
    3,
    0,
    '2026-06-16 14:50:47'
  );
INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1781598375864',
    'ENI SULISTIANA TK',
    '085755632262',
    'Kediren Ledok',
    'walkin',
    'TK Kediren',
    1,
    0,
    '2026-06-16 15:26:15'
  );
INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1781598879393',
    'ANJAR PAUD',
    '085236606785',
    'Kediren',
    'walkin',
    'PAUD Kediren',
    5,
    0,
    '2026-06-16 15:34:39'
  );
INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1782111141627',
    'SDN KEDIREN 2',
    '085649291623',
    'Kediren',
    'walkin',
    'SDN KEDIREN 2',
    1,
    0,
    '2026-06-22 13:52:21'
  );
INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1782899166594',
    'Notaris Mei Herlina',
    '085749008686',
    'Barat Pasar Baru Magetan',
    'service',
    'Kantor Notaris',
    1,
    0,
    '2026-07-01 16:46:06'
  );
INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1789917330623',
    'BUDI POLISI',
    '6285745414111',
    'Kediren RT 04',
    'walkin',
    NULL,
    6,
    0,
    '2026-09-20 22:15:30'
  );
INSERT INTO
  `customers` (
    `id`,
    `name`,
    `phone`,
    `address`,
    `type`,
    `company`,
    `total_trx`,
    `total_spend`,
    `created_at`
  )
VALUES
  (
    'c1789917362784',
    'FIDA',
    '6281234937880',
    'Lembeyan',
    'walkin',
    NULL,
    1,
    0,
    '2026-09-20 22:16:02'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: design_assignments
# ------------------------------------------------------------

INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    1,
    'ORD-9177',
    'des001',
    'selesai',
    '2026-03-10 12:40:10',
    '2026-03-10 12:47:46',
    '2026-03-10 13:58:14',
    NULL,
    NULL,
    '2026-03-10 12:40:10',
    '2026-03-10 13:58:14'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    2,
    'ORD-8330',
    'des002',
    'ditugaskan',
    '2026-03-10 13:40:09',
    NULL,
    NULL,
    NULL,
    NULL,
    '2026-03-10 13:40:09',
    '2026-03-10 13:40:09'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    3,
    'ORD-6334',
    'des001',
    'selesai',
    '2026-03-10 13:59:03',
    '2026-03-10 14:27:31',
    '2026-03-10 14:27:55',
    'siap cetak',
    NULL,
    '2026-03-10 13:59:03',
    '2026-03-10 14:27:55'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    4,
    'ORD-2966',
    'des001',
    'selesai',
    '2026-03-10 14:43:45',
    '2026-03-10 14:45:01',
    '2026-03-10 14:45:57',
    'Siap cetak mata ayam 5',
    NULL,
    '2026-03-10 14:43:45',
    '2026-03-10 14:45:57'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    5,
    'ORD-8287',
    'des001',
    'selesai',
    '2026-03-11 11:23:48',
    '2026-03-11 11:24:03',
    '2026-03-11 11:24:08',
    NULL,
    NULL,
    '2026-03-11 11:23:48',
    '2026-03-11 11:24:08'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    6,
    'ORD-3511',
    'des1773155248207',
    'selesai',
    '2026-03-11 11:41:24',
    '2026-03-11 11:53:06',
    '2026-03-11 11:53:23',
    NULL,
    NULL,
    '2026-03-11 11:41:24',
    '2026-03-11 11:53:23'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    7,
    'ORD-6955',
    'des001',
    'selesai',
    '2026-03-11 12:09:30',
    '2026-03-11 12:11:51',
    '2026-03-11 12:11:54',
    NULL,
    NULL,
    '2026-03-11 12:09:30',
    '2026-03-11 12:11:54'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    8,
    'ORD-2768',
    'des001',
    'selesai',
    '2026-03-14 01:48:47',
    '2026-04-02 10:44:57',
    '2026-04-02 10:45:11',
    NULL,
    NULL,
    '2026-03-14 01:48:47',
    '2026-04-02 10:45:11'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    9,
    'ORD-4309',
    'des1773155248207',
    'selesai',
    '2026-03-15 21:46:50',
    '2026-03-16 11:26:27',
    '2026-03-16 11:26:53',
    NULL,
    NULL,
    '2026-03-15 21:46:50',
    '2026-03-16 11:26:53'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    10,
    'ORD-1202',
    'des1773155248207',
    'ditugaskan',
    '2026-03-21 05:02:00',
    NULL,
    NULL,
    NULL,
    NULL,
    '2026-03-21 05:02:00',
    '2026-03-21 05:02:00'
  );
INSERT INTO
  `design_assignments` (
    `id`,
    `task_id`,
    `designer_id`,
    `status`,
    `assigned_at`,
    `started_at`,
    `finished_at`,
    `catatan`,
    `file_hasil_desain`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    11,
    'ORD-255793',
    'des001',
    'ditugaskan',
    '2026-09-20 22:32:05',
    NULL,
    NULL,
    NULL,
    NULL,
    '2026-09-20 22:32:05',
    '2026-09-20 22:32:05'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: design_logs
# ------------------------------------------------------------

INSERT INTO
  `design_logs` (
    `id`,
    `order_item_id`,
    `technician_id`,
    `start_time`,
    `end_time`,
    `total_durasi_menit`,
    `tarif_per_jam`,
    `total_biaya_desain`,
    `catatan`,
    `created_at`
  )
VALUES
  (
    1,
    'oi17730411013352rd6',
    'u1',
    '2026-03-09 07:25:15',
    '2026-03-09 07:25:27',
    NULL,
    50000,
    NULL,
    NULL,
    '2026-03-09 07:25:15'
  );
INSERT INTO
  `design_logs` (
    `id`,
    `order_item_id`,
    `technician_id`,
    `start_time`,
    `end_time`,
    `total_durasi_menit`,
    `tarif_per_jam`,
    `total_biaya_desain`,
    `catatan`,
    `created_at`
  )
VALUES
  (
    2,
    'oi17730411013352rd6',
    'u1',
    '2026-03-09 07:28:10',
    '2026-03-09 07:28:20',
    NULL,
    50000,
    NULL,
    NULL,
    '2026-03-09 07:28:10'
  );
INSERT INTO
  `design_logs` (
    `id`,
    `order_item_id`,
    `technician_id`,
    `start_time`,
    `end_time`,
    `total_durasi_menit`,
    `tarif_per_jam`,
    `total_biaya_desain`,
    `catatan`,
    `created_at`
  )
VALUES
  (
    3,
    'oi1773041922898ldnh',
    'u1',
    '2026-03-09 07:39:10',
    '2026-03-09 07:39:45',
    NULL,
    50000,
    NULL,
    NULL,
    '2026-03-09 07:39:10'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: design_sessions
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: digital_printing
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: dp_tasks
# ------------------------------------------------------------

INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-2088',
    'batal',
    'Pelanggan Umum',
    'c1774175866060',
    'Laminasi Glossy (4x3m)',
    'mat010',
    'Laminasi Glossy',
    4.00,
    3.00,
    420000.00,
    0.00,
    'normal',
    'Jdjdkkaka',
    'digital',
    NULL,
    1,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-03-23 17:02:36',
    '2026-03-24 00:51:19',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-255793',
    'batal',
    'ANJAR PAUD',
    'c1781598879393',
    'Artpaper 230 gr (1x1m)',
    'mat1789917674785',
    'Artpaper 230 gr',
    1.00,
    1.00,
    10000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    1,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-20 22:30:55',
    '2026-09-20 22:33:54',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-360775',
    'selesai',
    'BUDI POLISI',
    'c1789917330623',
    'FRONTLITE 440 GR GLOSSY 1,1 M (1.5x1.1m ×2pcs)',
    'mat1789917620890',
    'FRONTLITE 440 GR GLOSSY 1,1 M',
    1.50,
    1.10,
    165000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    2,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-21 17:26:00',
    '2026-09-21 17:34:10',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-458533',
    'batal',
    'BUDI POLISI',
    'c1789917330623',
    'Artpaper 230 gr (1.00x1.00m)',
    'mat1789917674785',
    'Artpaper 230 gr',
    1.00,
    1.00,
    10000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    1,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-20 22:34:18',
    '2026-09-20 23:59:14',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-488225',
    'batal',
    'BUDI POLISI',
    'c1789917330623',
    'Artpaper 230 gr (10 lembar)',
    'mat1789917674785',
    'Artpaper 230 gr',
    NULL,
    NULL,
    100000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    10,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-20 23:58:08',
    '2026-09-21 17:26:43',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-6920',
    'batal',
    'Pelanggan Umum',
    'c1774175866060',
    'Frontlite Standard 280gr (2x1m)',
    'mat001',
    'Frontlite Standard 280gr',
    2.00,
    1.00,
    50000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    1,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-03-24 00:56:31',
    '2026-03-24 00:56:38',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-821544',
    'selesai',
    'BUDI POLISI',
    'c1789917330623',
    'Artpaper 230 gr (10 lembar)',
    'mat1789917674785',
    'Artpaper 230 gr',
    NULL,
    NULL,
    100000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    10,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-21 17:17:01',
    '2026-09-21 17:27:59',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-8740',
    'batal',
    'CLARA PRINTING',
    'c1774175866060',
    'Laminasi Glossy (3x1m)',
    'mat010',
    'Laminasi Glossy',
    3.00,
    1.00,
    105000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    1,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-03-24 00:53:44',
    '2026-03-24 00:54:12',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-885994',
    'batal',
    'BUDI POLISI',
    'c1789917330623',
    'FRONTLITE 440 GR GLOSSY 1,1 M (1.00x1.00m)',
    'mat1789917620890',
    'FRONTLITE 440 GR GLOSSY 1,1 M',
    1.00,
    1.00,
    55000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    1,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-20 22:24:46',
    '2026-09-21 17:26:35',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-925895',
    'batal',
    'BUDI POLISI',
    'c1789917330623',
    'FRONTLITE 440 GR GLOSSY 1,1 M (1.50x1.1m)',
    'mat1789917620890',
    'FRONTLITE 440 GR GLOSSY 1,1 M',
    1.50,
    1.10,
    82500.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    2,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-21 17:18:46',
    '2026-09-21 17:24:13',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-927114',
    'batal',
    'BUDI POLISI',
    'c1789917330623',
    'FRONTLITE 440 GR GLOSSY 1,1 M (1.50x1.00m)',
    'mat1789917620890',
    'FRONTLITE 440 GR GLOSSY 1,1 M',
    1.50,
    1.00,
    82500.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    1,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-20 22:25:27',
    '2026-09-21 17:26:39',
    0.00
  );
INSERT INTO
  `dp_tasks` (
    `id`,
    `status`,
    `customerName`,
    `customerId`,
    `title`,
    `material_id`,
    `material_name`,
    `dimensions_w`,
    `dimensions_h`,
    `material_price`,
    `design_price`,
    `priority`,
    `pesan_desainer`,
    `type`,
    `file_url`,
    `qty`,
    `designer_id`,
    `designer_name`,
    `operator_id`,
    `operator_name`,
    `started_at`,
    `finished_at`,
    `dp_amount`,
    `is_paid`,
    `created_at`,
    `updated_at`,
    `denda_batal`
  )
VALUES
  (
    'ORD-945964',
    'selesai',
    'BUDI POLISI',
    'c1789917330623',
    'FRONTLITE 440 GR GLOSSY 1,1 M (1.1x1m)',
    'mat1789917620890',
    'FRONTLITE 440 GR GLOSSY 1,1 M',
    1.10,
    1.00,
    55000.00,
    0.00,
    'normal',
    NULL,
    'digital',
    NULL,
    1,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    NULL,
    0.00,
    0,
    '2026-09-21 17:19:06',
    '2026-09-21 17:27:56',
    0.00
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: employee_loans
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: employees
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: expenses
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: fotocopy_prices
# ------------------------------------------------------------

INSERT INTO
  `fotocopy_prices` (`id`, `paper`, `color`, `side`, `price`, `label`)
VALUES
  (
    'fc1',
    'HVS A4',
    'bw',
    '1',
    250,
    'HVS A4 - B/W - 1 Sisi'
  );
INSERT INTO
  `fotocopy_prices` (`id`, `paper`, `color`, `side`, `price`, `label`)
VALUES
  (
    'fc2',
    'HVS A4',
    'bw',
    '2',
    200,
    'HVS A4 - B/W - Bolak-balik'
  );
INSERT INTO
  `fotocopy_prices` (`id`, `paper`, `color`, `side`, `price`, `label`)
VALUES
  (
    'fc3',
    'HVS F4',
    'bw',
    '1',
    250,
    'HVS F4 - B/W - 1 Sisi'
  );
INSERT INTO
  `fotocopy_prices` (`id`, `paper`, `color`, `side`, `price`, `label`)
VALUES
  (
    'fc4',
    'HVS F4',
    'bw',
    '2',
    200,
    'HVS F4 - B/W - Bolak-balik'
  );
INSERT INTO
  `fotocopy_prices` (`id`, `paper`, `color`, `side`, `price`, `label`)
VALUES
  (
    'fc5',
    'HVS A3',
    'bw',
    '1',
    1000,
    'HVS A3 - B/W - 1 Sisi'
  );
INSERT INTO
  `fotocopy_prices` (`id`, `paper`, `color`, `side`, `price`, `label`)
VALUES
  (
    'fc6',
    'HVS A4',
    'color',
    '1',
    1000,
    'HVS A4 - Warna - 1 Sisi'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: handovers
# ------------------------------------------------------------

INSERT INTO
  `handovers` (
    `id`,
    `transaction_id`,
    `invoice_no`,
    `customer_name`,
    `receiver_name`,
    `receiver_phone`,
    `notes`,
    `handover_date`,
    `handover_by`
  )
VALUES
  (
    1,
    't1774173510749',
    'TRX-202603-2987',
    'Umum',
    'Umum',
    '',
    '',
    '2026-04-01 15:37:31',
    'Admin'
  );
INSERT INTO
  `handovers` (
    `id`,
    `transaction_id`,
    `invoice_no`,
    `customer_name`,
    `receiver_name`,
    `receiver_phone`,
    `notes`,
    `handover_date`,
    `handover_by`
  )
VALUES
  (
    2,
    't1774183855102',
    'TRX-202603-7418',
    'Umum',
    'Umum',
    '',
    '',
    '2026-04-01 15:37:35',
    'Admin'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: material_movements
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: materials
# ------------------------------------------------------------

INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat001',
    NULL,
    'Frontlite Standard 280gr',
    'digital',
    'm2',
    15000,
    25000,
    50.00,
    5.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:21:12'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat002',
    NULL,
    'Frontlite High-Res 340gr',
    'digital',
    'm2',
    22000,
    35000,
    30.00,
    5.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:21:14'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat003',
    'SKU-395078',
    'Albatros',
    'digital',
    'm2',
    45000,
    65000,
    20.00,
    3.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:21:19'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat004',
    NULL,
    'Bannertrans / Backlite',
    'digital',
    'm2',
    50000,
    75000,
    15.00,
    3.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:21:16'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat005',
    NULL,
    'Vinyl Stiker Glossy',
    'digital',
    'm2',
    30000,
    50000,
    25.00,
    5.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:21:05'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat006',
    NULL,
    'Vinyl Stiker Matte',
    'digital',
    'm2',
    32000,
    55000,
    20.00,
    5.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:21:03'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat007',
    NULL,
    'HVS A4 70gr',
    'offset',
    'rim',
    30000,
    45000,
    10.00,
    2.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:20:52'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat008',
    NULL,
    'HVS F4 70gr',
    'offset',
    'rim',
    33000,
    50000,
    10.00,
    2.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:20:55'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat009',
    NULL,
    'Art Paper 120gr',
    'offset',
    'lembar',
    500,
    900,
    500.00,
    50.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:20:59'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat010',
    NULL,
    'Laminasi Glossy',
    'digital',
    'm2',
    20000,
    35000,
    30.00,
    5.00,
    NULL,
    NULL,
    0,
    '2026-03-04 15:57:40',
    '2026-06-25 06:21:10'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat1773453500949',
    'SKU-308399',
    'Material Test 2',
    'Digital',
    'pcs',
    10000,
    15000,
    50.00,
    10.00,
    NULL,
    NULL,
    0,
    '2026-03-14 01:58:20',
    '2026-06-25 06:21:07'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat1773577514880',
    'SKU-447201',
    'Art Paper 260',
    'offset',
    'lembar',
    250000,
    425000,
    100.00,
    10.00,
    NULL,
    '1',
    0,
    '2026-03-15 12:25:14',
    '2026-06-25 06:20:40'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat1779357661900',
    'SKU-589555',
    'ID CARD',
    'digital',
    'pcs',
    4500,
    8000,
    500.00,
    0.00,
    NULL,
    '5b0aed99-f413-423d-bdb0-b67670636438',
    0,
    '2026-05-21 17:01:01',
    '2026-05-21 17:03:31'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat1779357849021',
    'SKU-817888',
    'ID CARD',
    'offset',
    'pcs',
    4500,
    8000,
    500.00,
    5.00,
    NULL,
    '5b0aed99-f413-423d-bdb0-b67670636438',
    0,
    '2026-05-21 17:04:09',
    '2026-06-25 06:20:57'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat1789917620890',
    'SKU-496967',
    'FRONTLITE 440 GR GLOSSY 1,1 M',
    'digital',
    'm2',
    44000,
    50000,
    10000.00,
    0.00,
    'Lantai 1',
    '4c523307-1658-4764-bf49-8f1e6a110b01',
    1,
    '2026-09-20 22:20:20',
    '2026-09-21 17:07:30'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat1789917674785',
    'SKU-625023',
    'Artpaper 230 gr',
    'digital',
    'lembar',
    2550,
    10000,
    10000.00,
    0.00,
    'Lantai 1',
    '4c523307-1658-4764-bf49-8f1e6a110b01',
    1,
    '2026-09-20 22:21:14',
    '2026-09-20 22:21:14'
  );
INSERT INTO
  `materials` (
    `id`,
    `barcode`,
    `nama_bahan`,
    `kategori`,
    `satuan`,
    `harga_modal`,
    `harga_jual`,
    `stok_saat_ini`,
    `stok_minimum`,
    `lokasi_rak`,
    `supplier_id`,
    `is_active`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'mat1789917711468',
    'SKU-677279',
    'Artpaper 210 gr',
    'digital',
    'lembar',
    2450,
    10000,
    10000.00,
    0.00,
    'Lantai 1',
    '4c523307-1658-4764-bf49-8f1e6a110b01',
    1,
    '2026-09-20 22:21:51',
    '2026-09-20 22:21:51'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: offset_orders
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: offset_printing
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: offset_products
# ------------------------------------------------------------

INSERT INTO
  `offset_products` (
    `id`,
    `nama_produk`,
    `deskripsi_singkat`,
    `harga_base`,
    `satuan`,
    `is_best_seller`,
    `image_url`
  )
VALUES
  (
    'op1',
    'Cetak Nota',
    'Rangkap/NCR (2-4 Ply) - Ukuran Custom (A4, A5, 1/3 A4)',
    25000.00,
    'buku',
    1,
    NULL
  );
INSERT INTO
  `offset_products` (
    `id`,
    `nama_produk`,
    `deskripsi_singkat`,
    `harga_base`,
    `satuan`,
    `is_best_seller`,
    `image_url`
  )
VALUES
  (
    'op2',
    'Cetak Buku',
    'Hard/Soft Cover Laminating - Jumlah Buku Min. 50 Eks',
    50000.00,
    'eks',
    0,
    NULL
  );
INSERT INTO
  `offset_products` (
    `id`,
    `nama_produk`,
    `deskripsi_singkat`,
    `harga_base`,
    `satuan`,
    `is_best_seller`,
    `image_url`
  )
VALUES
  (
    'op3',
    'Cetak Kalender',
    'Kalender Dinding & Meja - Kertas Art Paper / Ivory',
    15000.00,
    'pcs',
    0,
    NULL
  );
INSERT INTO
  `offset_products` (
    `id`,
    `nama_produk`,
    `deskripsi_singkat`,
    `harga_base`,
    `satuan`,
    `is_best_seller`,
    `image_url`
  )
VALUES
  (
    'op4',
    'Kartu Nama',
    'Standar & Premium (Spot UV) - Min. Order 1 Box (100 lbr)',
    35000.00,
    'box',
    0,
    NULL
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: order_items
# ------------------------------------------------------------

INSERT INTO
  `order_items` (
    `id`,
    `order_id`,
    `layanan`,
    `nama_item`,
    `material_id`,
    `ukuran_p`,
    `ukuran_l`,
    `luas_total`,
    `quantity`,
    `harga_satuan`,
    `subtotal`,
    `file_desain`,
    `catatan`
  )
VALUES
  (
    'oi17730411013352rd6',
    'ord1773041101325',
    'digital_printing',
    'Banner',
    'mat001',
    3.00,
    0.80,
    2.4000,
    1,
    25000,
    60000,
    NULL,
    NULL
  );
INSERT INTO
  `order_items` (
    `id`,
    `order_id`,
    `layanan`,
    `nama_item`,
    `material_id`,
    `ukuran_p`,
    `ukuran_l`,
    `luas_total`,
    `quantity`,
    `harga_satuan`,
    `subtotal`,
    `file_desain`,
    `catatan`
  )
VALUES
  (
    'oi1773041922898ldnh',
    'ord1773041922897',
    'digital_printing',
    'Banner Wrung',
    'mat004',
    2.00,
    1.00,
    2.0000,
    1,
    75000,
    150000,
    NULL,
    NULL
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: orders
# ------------------------------------------------------------

INSERT INTO
  `orders` (
    `id`,
    `order_number`,
    `customer_id`,
    `customer_name`,
    `user_id`,
    `total_harga`,
    `status_pembayaran`,
    `dp_amount`,
    `remaining`,
    `metode_pembayaran`,
    `deadline`,
    `catatan`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'ord1773041101325',
    'ORD-260001',
    NULL,
    'umum',
    'u1',
    60000,
    'belum_bayar',
    0,
    60000,
    'tunai',
    '2026-03-08',
    NULL,
    '2026-03-09 07:25:01',
    '2026-03-09 07:25:01'
  );
INSERT INTO
  `orders` (
    `id`,
    `order_number`,
    `customer_id`,
    `customer_name`,
    `user_id`,
    `total_harga`,
    `status_pembayaran`,
    `dp_amount`,
    `remaining`,
    `metode_pembayaran`,
    `deadline`,
    `catatan`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'ord1773041922897',
    'ORD-260002',
    NULL,
    'Alamsyah',
    'u1',
    150000,
    'belum_bayar',
    0,
    150000,
    'tunai',
    '2026-03-18',
    NULL,
    '2026-03-09 07:38:42',
    '2026-03-09 07:38:42'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: pricing_logs
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: pricing_rules
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: print_orders
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: product_options
# ------------------------------------------------------------

INSERT INTO
  `product_options` (
    `id`,
    `product_id`,
    `kategori_opsi`,
    `label_opsi`,
    `tambahan_biaya`
  )
VALUES
  ('po1', 'op1', 'Rangkap', '2 Ply', 0.00);
INSERT INTO
  `product_options` (
    `id`,
    `product_id`,
    `kategori_opsi`,
    `label_opsi`,
    `tambahan_biaya`
  )
VALUES
  ('po2', 'op1', 'Rangkap', '3 Ply', 5000.00);
INSERT INTO
  `product_options` (
    `id`,
    `product_id`,
    `kategori_opsi`,
    `label_opsi`,
    `tambahan_biaya`
  )
VALUES
  ('po3', 'op1', 'Rangkap', '4 Ply', 10000.00);
INSERT INTO
  `product_options` (
    `id`,
    `product_id`,
    `kategori_opsi`,
    `label_opsi`,
    `tambahan_biaya`
  )
VALUES
  (
    'po4',
    'op1',
    'Ukuran',
    'A4 (21 x 29.7 cm)',
    15000.00
  );
INSERT INTO
  `product_options` (
    `id`,
    `product_id`,
    `kategori_opsi`,
    `label_opsi`,
    `tambahan_biaya`
  )
VALUES
  ('po5', 'op1', 'Ukuran', 'A5 (14.8 x 21 cm)', 0.00);
INSERT INTO
  `product_options` (
    `id`,
    `product_id`,
    `kategori_opsi`,
    `label_opsi`,
    `tambahan_biaya`
  )
VALUES
  (
    'po6',
    'op1',
    'Ukuran',
    '1/3 A4 (10 x 21 cm)',
    -5000.00
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: production_status
# ------------------------------------------------------------

INSERT INTO
  `production_status` (
    `id`,
    `order_item_id`,
    `status`,
    `catatan_teknis`,
    `link_file_desain`,
    `foto_sebelum`,
    `foto_sesudah`,
    `operator_id`,
    `updated_at`
  )
VALUES
  (
    1,
    'oi17730411013352rd6',
    'selesai',
    NULL,
    NULL,
    NULL,
    NULL,
    'u1',
    '2026-03-09 07:31:57'
  );
INSERT INTO
  `production_status` (
    `id`,
    `order_item_id`,
    `status`,
    `catatan_teknis`,
    `link_file_desain`,
    `foto_sebelum`,
    `foto_sesudah`,
    `operator_id`,
    `updated_at`
  )
VALUES
  (
    2,
    'oi1773041922898ldnh',
    'selesai',
    NULL,
    NULL,
    NULL,
    NULL,
    'u1',
    '2026-03-09 07:40:14'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: products
# ------------------------------------------------------------

INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1774274054490',
    'PRD-MN38YLWI',
    'Kertas HVS F4 75gr',
    'kertas-2867',
    44000,
    55000,
    20,
    1,
    'rim',
    '?',
    '2026-10-07 16:01:17',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1774438374225',
    'TZ501',
    'POLPEN GEL INK PEN',
    'polpen-4484',
    2500,
    5000,
    12,
    2,
    'pcs',
    '?',
    '2026-03-25 11:32:54',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1775132313853',
    'PRD-MNHFY3FS',
    'Kertas Cover',
    'kertas-2867',
    350,
    750,
    100,
    10,
    'lembar',
    '?',
    '2026-04-02 12:18:33',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1779357921608',
    'PRD-MPFBRITS',
    'CETAK ID CARD',
    'idcard-1857',
    4500,
    8000,
    500,
    4,
    'pcs',
    '?',
    '2026-05-21 17:05:52',
    '/uploads/products/product-1779357921279-429680326.jpg'
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1780744646719',
    'PRD-MQ29DUZ3',
    'Gantungan Kunci',
    'idcard-1857',
    2500,
    5000,
    100,
    5,
    'pcs',
    '?',
    '2026-06-06 18:17:26',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1781490114417',
    'PRD-MQEL7TKG',
    'PIGORA 10 R (20X30)',
    'pigora-7038',
    15000,
    25000,
    9,
    2,
    'pcs',
    '?',
    '2026-06-15 09:21:54',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1782175409315',
    'PRD-MQPX82FU',
    'KERTAS COVER BC PUTIH ',
    'kertas-2867',
    28000,
    35000,
    2,
    1,
    'PAK',
    '?',
    '2026-06-23 07:43:29',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1782176700405',
    '8991389247013',
    'AMPLOP PAPERLINE 90 PPS',
    'amplop-7619',
    350,
    500,
    110,
    25,
    'pcs',
    '?',
    '2026-06-23 08:05:00',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1783508396572',
    'PRD-MRBYULZ0',
    'BUKU TULIS BIG BOSS 42',
    'buku-4277',
    24500,
    32000,
    3,
    1,
    'PAK',
    '?',
    '2026-07-08 17:59:56',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1783508460164',
    'PRD-MRBYVZ3E',
    'BUKU TULIS BIG BOSS 36',
    'buku-4277',
    35000,
    40000,
    3,
    1,
    'PAK',
    '?',
    '2026-07-08 18:01:00',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1783508547709',
    'PRD-MRBYXUP3',
    'BUKU TULIS SKOLA 50 LBR CAMPUS',
    'buku-4277',
    35000,
    42000,
    3,
    1,
    'PAK',
    '?',
    '2026-07-08 18:02:27',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1783508588468',
    'PRD-MRBYYQ62',
    'BUKU TULIS SIDU 58 ',
    'buku-4277',
    43500,
    49000,
    3,
    1,
    'PAK',
    '?',
    '2026-07-08 18:03:08',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1783508626276',
    'PRD-MRBYZJBY',
    'BUKU TILIS SIDU 32 LBR',
    'buku-4277',
    25500,
    30000,
    3,
    1,
    'PAK',
    '?',
    '2026-07-08 18:03:46',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1791363435714',
    'PRD-MUXVJD06',
    'MAP SNEIL BIG',
    'atk-1934',
    35000,
    49000,
    40,
    2,
    'LUSIN',
    '?',
    '2026-10-07 15:59:35',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1791363479855',
    'PRD-MUXVKB4E',
    'MAP SNEIL',
    'atk-1934',
    3000,
    4500,
    240,
    0,
    'pcs',
    '?',
    '2026-10-07 15:57:59',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1791363542555',
    'PRD-MUXVLNGH',
    'KERTAS A4 SINARLINE 75 GR',
    'kertas-2867',
    40000,
    48000,
    80,
    0,
    'rim',
    '?',
    '2026-10-07 16:00:43',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1791421582410',
    'PRD-MUYU5NAR',
    'Kertas A4 75 Gram',
    'kertas-2867',
    187500,
    227500,
    6,
    1,
    'box',
    '?',
    '2026-10-19 10:58:25',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'p1791421638662',
    'PRD-MUYU6UQE',
    'Kertas F4 75 Gram Natural',
    'kertas-2867',
    220500,
    262500,
    3,
    0,
    'box',
    '?',
    '2026-10-08 08:07:18',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187555-lorfh2',
    'FC-A4-1S',
    'Fotocopy HVS A4 (1 Sisi)',
    'cat-fotocopy',
    100,
    250,
    9999,
    100,
    'lembar',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187561-4u22ku',
    'FC-A4-2S',
    'Fotocopy HVS A4 (Bolak-Balik)',
    'cat-fotocopy',
    150,
    400,
    9999,
    100,
    'lembar',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187566-nuwj3i',
    'FC-F4-1S',
    'Fotocopy HVS F4/Folio (1 Sisi)',
    'cat-fotocopy',
    120,
    300,
    9999,
    100,
    'lembar',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187570-4phz3f',
    'FC-F4-2S',
    'Fotocopy HVS F4/Folio (Bolak-Balik)',
    'cat-fotocopy',
    180,
    500,
    9999,
    100,
    'lembar',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187573-57dctk',
    'FC-COL-A4',
    'Fotocopy Warna A4 HVS',
    'cat-fotocopy',
    500,
    1500,
    9999,
    100,
    'lembar',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187582-mg6k2b',
    'JLD-LAKBAN',
    'Jilid Lakban Hitam + Mika',
    'cat-jilid',
    1000,
    3000,
    999,
    10,
    'buku',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187586-or1bv1',
    'JLD-SPIRAL-P',
    'Jilid Spiral Plastik + Mika',
    'cat-jilid',
    2500,
    6000,
    999,
    10,
    'buku',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187588-4zcarb',
    'JLD-SPIRAL-K',
    'Jilid Spiral Kawat + Mika',
    'cat-jilid',
    4000,
    10000,
    999,
    10,
    'buku',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187594-3ico01',
    'JLD-HARDCOVER',
    'Jilid Hardcover Skripsi / Tesis',
    'cat-jilid',
    15000,
    35000,
    999,
    10,
    'buku',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187598-fyudiu',
    'BNR-FLX-280',
    'Banner Spanduk Flexi Standar 280gr',
    'cat-banner',
    12000,
    20000,
    999,
    10,
    'm2',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187601-pz8d0p',
    'BNR-FLX-340',
    'Banner Spanduk Flexi Tebal 340gr',
    'cat-banner',
    16000,
    25000,
    999,
    10,
    'm2',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187604-xf5cay',
    'BNR-FLX-KOR',
    'Banner Spanduk Flexi Korchin 440gr',
    'cat-banner',
    24000,
    35000,
    999,
    10,
    'm2',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-1795455187606-4ie4ny',
    'BNR-ALBATROS',
    'Banner Albatros Indoor (Roll/X-Banner)',
    'cat-banner',
    35000,
    55000,
    999,
    10,
    'm2',
    NULL,
    '2026-11-24 00:33:07',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-dummy-1',
    'SIDU32',
    'Buku Tulis SIDU 32',
    'buku-4277',
    2500,
    3500,
    12,
    2,
    'Buku',
    NULL,
    '2026-03-22 14:21:14',
    NULL
  );
INSERT INTO
  `products` (
    `id`,
    `code`,
    `name`,
    `category_id`,
    `buy_price`,
    `sell_price`,
    `stock`,
    `min_stock`,
    `unit`,
    `emoji`,
    `updated_at`,
    `image`
  )
VALUES
  (
    'prod-dummy-2',
    'BPN-Tizzo',
    'Polpen Tizzo 1 mm',
    'cat-dummy-1',
    3499,
    7000,
    12,
    2,
    'Box',
    NULL,
    '2026-03-22 14:22:12',
    NULL
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: purchase_items
# ------------------------------------------------------------

INSERT INTO
  `purchase_items` (
    `id`,
    `purchase_id`,
    `item_type`,
    `item_id`,
    `item_name`,
    `qty`,
    `unit_cost`,
    `subtotal`
  )
VALUES
  (
    1,
    'PURC-1774179657396',
    'product',
    'prod-dummy-1',
    'Buku Nota A5 NCR 2 Play',
    1.00,
    15001,
    15001
  );
INSERT INTO
  `purchase_items` (
    `id`,
    `purchase_id`,
    `item_type`,
    `item_id`,
    `item_name`,
    `qty`,
    `unit_cost`,
    `subtotal`
  )
VALUES
  (
    2,
    'PURC-F5267E8D-5220',
    'product',
    'p1791363435714',
    'MAP SNEIL BIG',
    20.00,
    35000,
    700000
  );
INSERT INTO
  `purchase_items` (
    `id`,
    `purchase_id`,
    `item_type`,
    `item_id`,
    `item_name`,
    `qty`,
    `unit_cost`,
    `subtotal`
  )
VALUES
  (
    3,
    'PURC-1A10E73F-3517',
    'product',
    'p1791363542555',
    'KERTAS A4 SINARLINE 75 GR',
    40.00,
    40000,
    1600000
  );
INSERT INTO
  `purchase_items` (
    `id`,
    `purchase_id`,
    `item_type`,
    `item_id`,
    `item_name`,
    `qty`,
    `unit_cost`,
    `subtotal`
  )
VALUES
  (
    4,
    'PURC-28DDCED2-7065',
    'product',
    'p1774274054490',
    'Kertas HVS F4 75gr',
    15.00,
    44000,
    660000
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: purchases
# ------------------------------------------------------------

INSERT INTO
  `purchases` (
    `id`,
    `invoice_no`,
    `supplier_id`,
    `supplier_name`,
    `date`,
    `total_amount`,
    `payment_status`,
    `notes`,
    `user_id`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'PURC-1774179657396',
    'INV-657396',
    NULL,
    'Umum',
    '2026-03-21 17:00:00',
    15001,
    'lunas',
    'Testing',
    'u1',
    '2026-03-22 11:40:57',
    '2026-03-22 11:40:57'
  );
INSERT INTO
  `purchases` (
    `id`,
    `invoice_no`,
    `supplier_id`,
    `supplier_name`,
    `date`,
    `total_amount`,
    `payment_status`,
    `notes`,
    `user_id`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'PURC-1A10E73F-3517',
    'INV-643517',
    'b8c0a98b-e476-44a3-a54e-f27e490eaba1',
    'ATLANTIK PONOROGO',
    '2026-10-07 00:00:00',
    1600000,
    'lunas',
    NULL,
    'u1',
    '2026-10-07 16:00:43',
    '2026-10-07 16:00:43'
  );
INSERT INTO
  `purchases` (
    `id`,
    `invoice_no`,
    `supplier_id`,
    `supplier_name`,
    `date`,
    `total_amount`,
    `payment_status`,
    `notes`,
    `user_id`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'PURC-28DDCED2-7065',
    'INV-677065',
    'b8c0a98b-e476-44a3-a54e-f27e490eaba1',
    'ATLANTIK PONOROGO',
    '2026-10-07 00:00:00',
    660000,
    'lunas',
    NULL,
    'u1',
    '2026-10-07 16:01:17',
    '2026-10-07 16:01:17'
  );
INSERT INTO
  `purchases` (
    `id`,
    `invoice_no`,
    `supplier_id`,
    `supplier_name`,
    `date`,
    `total_amount`,
    `payment_status`,
    `notes`,
    `user_id`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'PURC-F5267E8D-5220',
    'INV-575220',
    'b8c0a98b-e476-44a3-a54e-f27e490eaba1',
    'ATLANTIK PONOROGO',
    '2026-10-07 00:00:00',
    700000,
    'lunas',
    NULL,
    'u1',
    '2026-10-07 15:59:35',
    '2026-10-07 15:59:35'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: salaries
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: service_orders
# ------------------------------------------------------------

INSERT INTO
  `service_orders` (
    `id`,
    `service_no`,
    `customer_id`,
    `customer_name`,
    `phone`,
    `machine_info`,
    `serial_no`,
    `complaint`,
    `condition_physic`,
    `diagnosis`,
    `labor_cost`,
    `dp_amount`,
    `total_cost`,
    `status`,
    `technician_id`,
    `warranty_end`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    1,
    'SRV-202607-0001',
    'c1782899166594',
    'Notaris Mei Herlina',
    '085749008686',
    'Bizhub 164',
    '-',
    'Tombol Geser Kiri Tidak Berfungsi',
    NULL,
    NULL,
    100000,
    0.00,
    100000,
    'approval',
    'u4',
    NULL,
    '2026-07-01 16:47:10',
    '2026-07-01 16:50:34'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: service_spareparts
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: settings
# ------------------------------------------------------------

INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (1, 'tarif_desain_per_jam', '50000');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (2, 'ppn_persen', '0');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (3, 'nama_toko', 'Abadi Jaya Copier');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (4, 'alamat_toko', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (5, 'no_whatsapp_toko', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (6, 'store_name', 'FOTOCOPY ABADI JAYA');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    7,
    'store_address',
    'Dsn. Selungguh Rt 06 Desa Kediren Kec. Lembeyan, Kab. Magetan'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (8, 'store_phone', '085655620979');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    9,
    'store_maps_url',
    'https://maps.app.goo.gl/DD3kUGfTmqaZ9iDd7'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    10,
    'store_logo',
    'data:image/webp;base64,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'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (11, 'landing_logo', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (12, 'landing_favicon', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (13, 'receipt_footer', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (14, 'printer_size', 'inkjet');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (15, 'printer_name', 'EPSON LX-310');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (16, 'paper_size', 'A4');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (17, 'auto_print', 'false');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (18, 'landing_gallery', '[]');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (19, 'fc_discounts', '[]');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (20, 'midtrans_key', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (21, 'midtrans_is_production', 'false');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (22, 'dana_number', '085655620979');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (23, 'dana_name', 'SUPRIYANTO');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (24, 'bank_name', 'BANK BCA');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (25, 'bank_account', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (26, 'bank_account_name', 'SUPRIYANTO');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    27,
    'print_prices',
    '[{\"id\":\"1774179838786\",\"paper\":\"HVS EPSON\",\"color\":\"bw\",\"price\":\"500\"},{\"id\":\"1774179843217\",\"paper\":\"HVS EPSON\",\"color\":\"color\",\"price\":\"1000\"},{\"id\":\"1774179893993\",\"paper\":\"PRINT KERTAS COVER\",\"color\":\"color\",\"price\":\"1500\"},{\"id\":\"1774179915393\",\"paper\":\"PRINT COPY A4 F4 CANON\",\"color\":\"bw\",\"price\":\"250\"},{\"id\":\"1774328770287\",\"paper\":\"CETAK FOTO 3R\",\"color\":\"color\",\"price\":\"3000\"},{\"id\":\"1781596126169\",\"paper\":\"PRINT FULL COLOR\",\"color\":\"color\",\"side\":\"1\",\"price\":\"1500\"},{\"id\":\"1781598597047\",\"paper\":\"STICKER GLOSSY A4\",\"color\":\"color\",\"side\":\"1\",\"price\":\"5000\"},{\"id\":\"1782176287612\",\"paper\":\"AMPLOP EPSON\",\"color\":\"color\",\"side\":\"1\",\"price\":\"250\"},{\"id\":\"1782524013595\",\"paper\":\"PHOTO A4 FULL\",\"color\":\"color\",\"side\":\"1\",\"price\":\"8000\"},{\"id\":\"1782524030515\",\"paper\":\"PHOTO 3R\",\"color\":\"color\",\"side\":\"1\",\"price\":\"3000\"},{\"id\":\"1782524057192\",\"paper\":\"PHOTO 2R\",\"color\":\"color\",\"side\":\"1\",\"price\":\"2000\"},{\"id\":\"1782524084680\",\"paper\":\"PHOTO 3X4\",\"color\":\"color\",\"side\":\"1\",\"price\":\"1000\"},{\"id\":\"1782524098471\",\"paper\":\"PHOTO 4X6\",\"color\":\"color\",\"side\":\"1\",\"price\":\"1500\"},{\"id\":\"1782524107335\",\"paper\":\"PHOTO 10R JUMBO\",\"color\":\"color\",\"side\":\"1\",\"price\":\"15000\"},{\"id\":\"1782524140479\",\"paper\":\"PHOTO 10RS\",\"color\":\"bw\",\"side\":\"1\",\"price\":\"8000\"},{\"id\":\"1784212542214\",\"paper\":\"PRINT ART PAPER 260 GRAM A4\",\"color\":\"color\",\"side\":\"1\",\"price\":\"5000\"}]'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    28,
    'binding_prices',
    '[{\"id\":\"1774179864153\",\"name\":\"JILID BIASA PLASTIK\",\"price\":\"3500\"},{\"id\":\"1774179879153\",\"name\":\"JILID BIASA COVER\",\"price\":\"3500\"},{\"id\":\"1775124089100\",\"name\":\"Laminating A4 & F4\",\"price\":\"4000\"}]'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    29,
    'kategori_bahan',
    '[\"digital\",\"offset\",\"atk\",\"finishing\"]'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    30,
    'satuan_unit',
    '[\"lembar\",\"roll\",\"m2\",\"pcs\",\"box\",\"rim\",\"kg\",\"liter\",\"set\"]'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (31, 'install_date', '2026-05-18T13:39:05.059Z');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    32,
    'license_key',
    'QWJhZGkgSmF5YSBDb3BpZXI6OjoyMDMwLTEyLTMxOjo6OThDQTlGMDlENzc3NEM0ODM0QkFDQUYwRTIyRDFCMjk6Ojp7fTo6OjA2OWU3ODhjNTQ3N2I1Y2M='
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (33, 'store_email', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (34, 'tax_enabled', 'false');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (35, 'tax_percentage', '11');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (36, 'fingerprint_ip', '192.168.1.201');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (37, 'fingerprint_port', '4370');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (38, 'telegram_bot_token', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (39, 'telegram_chat_id', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (40, 'telegram_enabled', 'false');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (41, 'telegram_stok_kritis', 'true');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (42, 'telegram_laporan_kasir', 'true');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (43, 'telegram_security_alert', 'false');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (44, 'telegram_error_monitoring', 'false');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (45, 'wa_gateway_url', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (46, 'wa_api_key', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (47, 'wa_session_name', 'default');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (48, 'wa_sender_number', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    49,
    'wa_template_inv',
    'Halo *{{name}}*, pesanan Anda *#{{invoice}}* sebesar *{{total}}* sedang kami proses. Terima kasih!'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    50,
    'wa_template_process',
    'Halo *{{name}}*, pesanan *#{{invoice}}* sedang dalam proses produksi/pengerjaan.'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    51,
    'wa_template_done',
    'Halo *{{name}}*, pesanan *#{{invoice}}* sudah selesai dan siap diambil. Silakan datang ke toko.'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (
    52,
    'wa_template_kasir',
    'LAPORAN KASIR: Transaksi baru *#{{invoice}}* senilai *{{total}}* oleh *{{user}}*.'
  );
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (53, 'cdn_account_id', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (54, 'cdn_bucket_name', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (55, 'cdn_access_key', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (56, 'cdn_secret_key', '');
INSERT INTO
  `settings` (`id`, `key`, `value`)
VALUES
  (57, 'cdn_custom_domain', '');

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: spk
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: spk_handovers
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: spk_logs
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: spk_payments
# ------------------------------------------------------------


# ------------------------------------------------------------
# DATA DUMP FOR TABLE: stock_movements
# ------------------------------------------------------------

INSERT INTO
  `stock_movements` (
    `id`,
    `product_id`,
    `type`,
    `qty`,
    `date`,
    `reference`,
    `notes`
  )
VALUES
  (
    1,
    'prod-dummy-1',
    'in',
    1,
    '2026-03-22 11:40:57',
    'PURC-1774179657396',
    'Restock Barang Masuk'
  );
INSERT INTO
  `stock_movements` (
    `id`,
    `product_id`,
    `type`,
    `qty`,
    `date`,
    `reference`,
    `notes`
  )
VALUES
  (
    2,
    'p1791363435714',
    'in',
    20,
    '2026-10-07 15:59:35',
    'PURC-F5267E8D-5220',
    'Restock Barang Masuk'
  );
INSERT INTO
  `stock_movements` (
    `id`,
    `product_id`,
    `type`,
    `qty`,
    `date`,
    `reference`,
    `notes`
  )
VALUES
  (
    3,
    'p1791363542555',
    'in',
    40,
    '2026-10-07 16:00:43',
    'PURC-1A10E73F-3517',
    'Restock Barang Masuk'
  );
INSERT INTO
  `stock_movements` (
    `id`,
    `product_id`,
    `type`,
    `qty`,
    `date`,
    `reference`,
    `notes`
  )
VALUES
  (
    4,
    'p1774274054490',
    'in',
    15,
    '2026-10-07 16:01:17',
    'PURC-28DDCED2-7065',
    'Restock Barang Masuk'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: suppliers
# ------------------------------------------------------------

INSERT INTO
  `suppliers` (
    `id`,
    `name`,
    `contact_person`,
    `phone`,
    `address`,
    `notes`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    '2ded4e18-10bf-4fa8-817b-9e27b708b611',
    'JET PRINT',
    NULL,
    NULL,
    NULL,
    NULL,
    '2026-07-16 21:46:19',
    '2026-07-16 21:46:19'
  );
INSERT INTO
  `suppliers` (
    `id`,
    `name`,
    `contact_person`,
    `phone`,
    `address`,
    `notes`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    '4c523307-1658-4764-bf49-8f1e6a110b01',
    'JET PRINT NUSANTARA',
    'admin',
    '6285136785050',
    'Ponorogo',
    'Digital Printing',
    '2026-09-20 22:17:51',
    '2026-09-20 22:17:51'
  );
INSERT INTO
  `suppliers` (
    `id`,
    `name`,
    `contact_person`,
    `phone`,
    `address`,
    `notes`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    '5b0aed99-f413-423d-bdb0-b67670636438',
    'PERCETAKAN AN NUR MEDIA',
    NULL,
    NULL,
    NULL,
    NULL,
    '2026-05-21 17:00:56',
    '2026-05-21 17:00:56'
  );
INSERT INTO
  `suppliers` (
    `id`,
    `name`,
    `contact_person`,
    `phone`,
    `address`,
    `notes`,
    `created_at`,
    `updated_at`
  )
VALUES
  (
    'b8c0a98b-e476-44a3-a54e-f27e490eaba1',
    'ATLANTIK PONOROGO',
    'ANING',
    '081200562456',
    'Ponorogo',
    'Jadwal kirim setiap hari rabu',
    '2026-03-22 14:11:34',
    '2026-03-22 14:11:34'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: tiered_pricing_rules
# ------------------------------------------------------------

INSERT INTO
  `tiered_pricing_rules` (
    `id`,
    `product_id`,
    `min_kuantitas`,
    `max_kuantitas`,
    `diskon_persen`,
    `harga_per_unit_akhir`,
    `urutan_tier`
  )
VALUES
  (1, 'prod-dummy-1', 1, 10, 0.00, 25000.00, 1);
INSERT INTO
  `tiered_pricing_rules` (
    `id`,
    `product_id`,
    `min_kuantitas`,
    `max_kuantitas`,
    `diskon_persen`,
    `harga_per_unit_akhir`,
    `urutan_tier`
  )
VALUES
  (2, 'prod-dummy-1', 11, 50, 10.00, 22500.00, 2);
INSERT INTO
  `tiered_pricing_rules` (
    `id`,
    `product_id`,
    `min_kuantitas`,
    `max_kuantitas`,
    `diskon_persen`,
    `harga_per_unit_akhir`,
    `urutan_tier`
  )
VALUES
  (3, 'prod-dummy-1', 51, NULL, 25.00, 18750.00, 3);
INSERT INTO
  `tiered_pricing_rules` (
    `id`,
    `product_id`,
    `min_kuantitas`,
    `max_kuantitas`,
    `diskon_persen`,
    `harga_per_unit_akhir`,
    `urutan_tier`
  )
VALUES
  (4, 'prod-dummy-2', 1, 5, 0.00, 35000.00, 1);
INSERT INTO
  `tiered_pricing_rules` (
    `id`,
    `product_id`,
    `min_kuantitas`,
    `max_kuantitas`,
    `diskon_persen`,
    `harga_per_unit_akhir`,
    `urutan_tier`
  )
VALUES
  (5, 'prod-dummy-2', 6, 20, 5.00, 33250.00, 2);
INSERT INTO
  `tiered_pricing_rules` (
    `id`,
    `product_id`,
    `min_kuantitas`,
    `max_kuantitas`,
    `diskon_persen`,
    `harga_per_unit_akhir`,
    `urutan_tier`
  )
VALUES
  (6, 'prod-dummy-2', 21, NULL, 15.00, 29750.00, 3);

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: transaction_details
# ------------------------------------------------------------

INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774173465451704',
    't1774173465448',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    2,
    250,
    500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774173510751947',
    't1774173510749',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    2,
    250,
    500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774183855106734',
    't1774183855102',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    4,
    250,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774183908258516',
    't1774183908254',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    4,
    250,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774328800369781',
    't1774328800360',
    NULL,
    'Print CETAK FOTO 3R (Warna)',
    1,
    3000,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td177437427732492',
    't1774374277322',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    4,
    250,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774374922292915',
    't1774374922291',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    4,
    250,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774416180878371',
    't1774416180876',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    4,
    250,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774432502922163',
    't1774432502919',
    NULL,
    'Print PRINT COPY A4 F4 CANON (B/W)',
    25,
    250,
    6250,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774438411961605',
    't1774438411959',
    NULL,
    'POLPEN GEL INK PEN',
    1,
    5000,
    5000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td177443841196227',
    't1774438411959',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    10,
    250,
    2500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1774971468698825',
    't1774971468692',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    3,
    250,
    750,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1775058089941390',
    't1775058089937',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    3,
    250,
    750,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1775058124135298',
    't1775058124133',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    4,
    250,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1775124143837626',
    't1775124143835',
    NULL,
    'Laminating A4 & F4',
    1,
    4000,
    4000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1775124143837631',
    't1775124143835',
    NULL,
    'Print PRIN KERTAS COVER EPSON (B/W)',
    1,
    1500,
    1500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td17751249390843',
    't1775124939081',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    40,
    250,
    10000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1775124939085335',
    't1775124939081',
    NULL,
    'Print HVS A4 EPSON (Warna)',
    1,
    1000,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1775124939085341',
    't1775124939081',
    NULL,
    'Fotocopy HVS A4 (B/W, Bolak-balik)',
    10,
    400,
    4000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1779357990463194',
    't1779357990460',
    NULL,
    'CETAK ID CARD',
    198,
    8000,
    1584000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1779358153482406',
    't1779358153481',
    NULL,
    'Print PRINT COPY A4 F4 CANON BW (1 Sisi)',
    85,
    250,
    21250,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1780635268893190',
    't1780635268889',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    20,
    250,
    5000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1780744682674382',
    't1780744682670',
    NULL,
    'Gantungan Kunci',
    2,
    5000,
    10000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1780789281305494',
    't1780789281303',
    NULL,
    'Fotocopy HVS A3 (B/W, 1 Sisi)',
    1,
    1000,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1780789281306989',
    't1780789281303',
    NULL,
    'Kertas Cover',
    1,
    750,
    750,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1780807034364821',
    't1780807034360',
    NULL,
    'Print PRINT COPY A4 F4 CANON BW (1 Sisi)',
    75,
    250,
    18750,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td17809328716595',
    't1780932871652',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    14,
    250,
    3500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1781596101110466',
    't1781596101102',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    75,
    250,
    18750,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1781596273570108',
    't1781596273569',
    NULL,
    'Print PRIN HVS A4 FULL COLOR BW (1 Sisi)',
    65,
    1500,
    97500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1781598412886504',
    't1781598412885',
    NULL,
    'Print PRIN HVS A4 FULL COLOR BW (1 Sisi)',
    45,
    1500,
    67500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1781598674818199',
    't1781598674817',
    NULL,
    'Print STICKER GLOSSY A4 COLOR (1 Sisi)',
    3,
    5000,
    15000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782177943067901',
    't1782177943062',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    80,
    250,
    20000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782177943068104',
    't1782177943062',
    NULL,
    'Print HVS A4 EPSON BW (1 Sisi)',
    126,
    500,
    63000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782177943068369',
    't1782177943062',
    NULL,
    'Print PRIN KERTAS COVER COLOR (1 Sisi)',
    13,
    1500,
    19500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782177943072859',
    't1782177943062',
    NULL,
    'Print AMPLOP EPSON COLOR (1 Sisi)',
    58,
    250,
    14500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782177943079410',
    't1782177943062',
    NULL,
    'KERTAS COVER BC PUTIH ',
    1,
    35000,
    35000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782177943079910',
    't1782177943062',
    NULL,
    'AMPLOP PAPERLINE 90 PPS',
    58,
    500,
    29000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782317278709122',
    't1782317278705',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    76,
    500,
    38000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td178252438673316',
    't1782524386730',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    4,
    500,
    2000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td178252438673441',
    't1782524386730',
    NULL,
    'Print PHOTO 3R COLOR (1 Sisi)',
    1,
    3000,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782526251176981',
    't1782526251173',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    10,
    500,
    5000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td17825370581818519',
    't1782528225772',
    NULL,
    'PRINT A4 EPSON',
    1,
    500,
    500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td17825370581819677',
    't1782528225772',
    NULL,
    'Print STICKER GLOSSY A4 COLOR (1 Sisi)',
    1,
    5000,
    5000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782556796534699',
    't1782556796528',
    NULL,
    'Print STICKER GLOSSY A4 COLOR (1 Sisi)',
    1,
    5000,
    5000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782606685760975',
    't1782606685755',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    25,
    250,
    6250,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782657853851435',
    't1782657853849',
    NULL,
    'Print PHOTO 2R COLOR (1 Sisi)',
    6,
    2000,
    12000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1782975955198484',
    't1782975955184',
    NULL,
    'Print HVS EPSON COLOR (1 Sisi)',
    6,
    1000,
    6000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783423950014541',
    't1783423950012',
    NULL,
    'Fotocopy HVS F4 (B/W, Bolak-balik)',
    100,
    200,
    20000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783423950016303',
    't1783423950012',
    NULL,
    'JILID BIASA COVER',
    1,
    3500,
    3500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783441351474692',
    't1783441351470',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    153,
    500,
    76500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783526147739836',
    't1783526147736',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    470,
    500,
    235000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783692667014888',
    't1783692666976',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    29,
    250,
    7250,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783770249444765',
    't1783770249426',
    NULL,
    'Print STICKER GLOSSY A4 COLOR (1 Sisi)',
    2,
    5000,
    10000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td178394819113213',
    't1783948191131',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    102,
    250,
    25500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783948191132585',
    't1783948191131',
    NULL,
    'Print PRINT FULL COLOR COLOR (1 Sisi)',
    7,
    1500,
    10500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783951574385460',
    't1783951574383',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    80,
    500,
    40000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783951574386147',
    't1783951574383',
    NULL,
    'Print PRINT COPY A4 F4 CANON BW (1 Sisi)',
    100,
    250,
    25000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td178395157438641',
    't1783951574383',
    NULL,
    'JILID BIASA COVER',
    1,
    3500,
    3500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783951574386507',
    't1783951574383',
    NULL,
    'Print PRINT KERTAS COVER COLOR (1 Sisi)',
    1,
    1500,
    1500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1783951574386866',
    't1783951574383',
    NULL,
    'Print STICKER GLOSSY A4 COLOR (1 Sisi)',
    1,
    5000,
    5000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784028704595960',
    't1784028704587',
    NULL,
    'Print PHOTO 2R COLOR (1 Sisi)',
    2,
    2000,
    4000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784028704601134',
    't1784028704587',
    NULL,
    'Print PHOTO 4X6 COLOR (1 Sisi)',
    2,
    1500,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784028773090279',
    't1784028773086',
    NULL,
    'Print HVS EPSON COLOR (1 Sisi)',
    1,
    1000,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784028773090546',
    't1784028773086',
    NULL,
    'Laminating A4 & F4',
    1,
    4000,
    4000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td178411572863774',
    't1784115728632',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    70,
    250,
    17500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784210518835882',
    't1784210518825',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    8,
    250,
    2000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784210518836326',
    't1784210518825',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    2,
    500,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784210518836730',
    't1784210518825',
    NULL,
    'Print PHOTO 3X4 COLOR (1 Sisi)',
    3,
    1000,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784210518836755',
    't1784210518825',
    NULL,
    'Print PHOTO 4X6 COLOR (1 Sisi)',
    3,
    1500,
    4500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td178421235717114',
    't1784212357166',
    NULL,
    'Print STICKER GLOSSY A4 COLOR (1 Sisi)',
    3,
    5000,
    15000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784212357171179',
    't1784212357166',
    NULL,
    'Print PRINT KERTAS COVER COLOR (1 Sisi)',
    2,
    1500,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784212357171784',
    't1784212357166',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    84,
    500,
    42000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784212357172593',
    't1784212357166',
    NULL,
    'CETAK ID CARD',
    1,
    8000,
    8000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784212454067546',
    't1784212454061',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    6,
    500,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784212454068953',
    't1784212454061',
    NULL,
    'CETAK ID CARD',
    1,
    8000,
    8000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784212975045961',
    't1784212975044',
    NULL,
    'Print PRINT ART PAPER 260 GRAM A4 COLOR (1 Sisi)',
    21,
    5000,
    105000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784213031517191',
    't1784213031513',
    NULL,
    'Print PRINT ART PAPER 260 GRAM A4 COLOR (1 Sisi)',
    18,
    5000,
    90000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784213031518110',
    't1784213031513',
    NULL,
    'Print PRINT KERTAS COVER COLOR (1 Sisi)',
    20,
    1500,
    30000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784290112165756',
    't1784290112161',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    4,
    250,
    1000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784596864025451',
    't1784596864021',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    36,
    500,
    18000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784596864027631',
    't1784596864021',
    NULL,
    'Print PRINT KERTAS COVER COLOR (1 Sisi)',
    2,
    1500,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784596864028819',
    't1784596864021',
    NULL,
    'JILID BIASA COVER',
    1,
    3500,
    3500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784598830769299',
    't1784598830767',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    18,
    250,
    4500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784634306552473',
    't1784634306549',
    NULL,
    'JILID BIASA COVER',
    3,
    3500,
    10500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td178463430655325',
    't1784634306549',
    NULL,
    'Fotocopy HVS A4 (B/W, Bolak-balik)',
    102,
    200,
    20400,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784677318013584',
    't1784677318010',
    NULL,
    'Fotocopy HVS A4 (B/W, Bolak-balik)',
    36,
    200,
    7200,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784677318015109',
    't1784677318010',
    NULL,
    'JILID BIASA COVER',
    1,
    3500,
    3500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784677318016291',
    't1784677318010',
    NULL,
    'Print PRINT KERTAS COVER COLOR (1 Sisi)',
    2,
    1500,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784730221843891',
    't1784730221839',
    NULL,
    'Fotocopy HVS A4 (B/W, Bolak-balik)',
    246,
    200,
    49200,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784730221844734',
    't1784730221839',
    NULL,
    'Print HVS EPSON COLOR (1 Sisi)',
    20,
    1000,
    20000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784730221845596',
    't1784730221839',
    NULL,
    'Print PRINT KERTAS COVER COLOR (1 Sisi)',
    4,
    1500,
    6000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1784730221845945',
    't1784730221839',
    NULL,
    'JILID BIASA COVER',
    2,
    3500,
    7000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1785501947799398',
    't1785501947789',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    80,
    250,
    20000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1786714814893874',
    't1786714814890',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    49,
    250,
    12250,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789917886248729',
    't1789917886247',
    NULL,
    'FRONTLITE 440 GR GLOSSY 1,1 M (1x1m)',
    1,
    55000,
    55000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789917927373745',
    't1789917927372',
    NULL,
    'FRONTLITE 440 GR GLOSSY 1,1 M (1.5x1m)',
    1,
    82500,
    82500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789918256041556',
    't1789918256040',
    NULL,
    'Artpaper 230 gr (1x1m)',
    1,
    10000,
    10000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789918458787955',
    't1789918458786',
    NULL,
    'Artpaper 230 gr (1x1m)',
    1,
    10000,
    10000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789980399224942',
    't1789980399221',
    NULL,
    'Print PRINT COPY A4 F4 CANON BW (1 Sisi)',
    270,
    250,
    67500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td178998039922557',
    't1789980399221',
    NULL,
    'Print HVS EPSON BW (1 Sisi)',
    1,
    500,
    500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789980399231133',
    't1789980399221',
    NULL,
    'Print PRINT FULL COLOR COLOR (1 Sisi)',
    30,
    1500,
    45000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789980399231750',
    't1789980399221',
    NULL,
    'Print HVS EPSON COLOR (1 Sisi)',
    12,
    1000,
    12000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789985822017607',
    't1789985822016',
    NULL,
    'Artpaper 230 gr (10 lembar)',
    10,
    10000,
    100000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789985946208313',
    't1789985946207',
    NULL,
    'FRONTLITE 440 GR GLOSSY 1,1 M (1.1x1m)',
    1,
    55000,
    55000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789986361028252',
    't1789986361025',
    NULL,
    'FRONTLITE 440 GR GLOSSY 1,1 M (1.5x1.1m ×2pcs)',
    2,
    82500,
    165000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789992257099103',
    't1789992257094',
    NULL,
    'Print PRINT KERTAS COVER COLOR (1 Sisi)',
    2,
    1500,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1789992257100775',
    't1789992257094',
    NULL,
    'Print HVS EPSON COLOR (1 Sisi)',
    2,
    1000,
    2000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1790010140356389',
    't1790010140354',
    NULL,
    'Fotocopy HVS A4 (B/W, Bolak-balik)',
    64,
    200,
    12800,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1790010140356739',
    't1790010140354',
    NULL,
    'JILID BIASA COVER',
    1,
    3500,
    3500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1790010140356841',
    't1790010140354',
    NULL,
    'Print PRINT KERTAS COVER COLOR (1 Sisi)',
    2,
    1500,
    3000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td179138335625735',
    't1791383356252',
    NULL,
    'Print PRINT COPY A4 F4 CANON BW (1 Sisi)',
    62,
    250,
    15500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td179238236081042',
    't1792382360809',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    27,
    250,
    6750,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1792382360811366',
    't1792382360809',
    NULL,
    'Fotocopy HVS F4 (B/W, Bolak-balik)',
    208,
    200,
    41600,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1792382360811439',
    't1792382360809',
    NULL,
    'Kertas F4 75 Gram Natural',
    1,
    262500,
    262500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1792382360812971',
    't1792382360809',
    NULL,
    'Kertas A4 75 Gram',
    1,
    227500,
    227500,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1792382505138395',
    't1792382505137',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    120,
    250,
    30000,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1792382505138538',
    't1792382505137',
    NULL,
    'Fotocopy HVS F4 (B/W, 1 Sisi)',
    15,
    250,
    3750,
    0,
    NULL
  );
INSERT INTO
  `transaction_details` (
    `id`,
    `transaction_id`,
    `product_id`,
    `name`,
    `qty`,
    `price`,
    `subtotal`,
    `discount`,
    `note`
  )
VALUES
  (
    'td1792382505139915',
    't1792382505137',
    NULL,
    'Fotocopy HVS A4 (B/W, 1 Sisi)',
    60,
    250,
    15000,
    0,
    NULL
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: transactions
# ------------------------------------------------------------

INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774173465448',
    'TRX-202603-2545',
    '2026-03-22 02:57:45',
    NULL,
    'Fotocopy Anggun ',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    500,
    0,
    0,
    500,
    500,
    500,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774173510749',
    'TRX-202603-2987',
    '2026-03-22 02:58:30',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    500,
    0,
    0,
    500,
    500,
    500,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774183855102',
    'TRX-202603-7418',
    '2026-03-22 05:50:55',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    1000,
    0,
    0,
    1000,
    1000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774183908254',
    'TRX-202603-2152',
    '2026-03-22 05:51:48',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    1000,
    0,
    0,
    1000,
    1000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774328800360',
    'TRX-202603-9614',
    '2026-03-23 22:06:40',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    3000,
    0,
    0,
    3000,
    3000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774374277322',
    'TRX-202603-2662',
    '2026-03-24 10:44:37',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    1000,
    0,
    0,
    1000,
    1000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774374922291',
    'TRX-202603-9586',
    '2026-03-24 10:55:22',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    1000,
    0,
    0,
    1000,
    1000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774416180876',
    'TRX-202603-6443',
    '2026-03-24 22:23:02',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    1000,
    0,
    0,
    1000,
    1000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774432502919',
    'TRX-202603-9989',
    '2026-03-25 02:55:02',
    NULL,
    'nogrek',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    6250,
    0,
    0,
    6250,
    6250,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774438411959',
    'TRX-202603-1505',
    '2026-03-25 04:33:31',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    7500,
    0,
    0,
    7500,
    7500,
    500,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1774971468692',
    'TRX-202603-8009',
    '2026-03-31 08:37:48',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    750,
    0,
    0,
    750,
    750,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1775058089937',
    'TRX-202604-1522',
    '2026-04-01 08:41:29',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    750,
    0,
    0,
    750,
    750,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1775058124133',
    'TRX-202604-3417',
    '2026-04-01 08:42:04',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    1000,
    0,
    0,
    1000,
    1000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1775124143835',
    'TRX-202604-4887',
    '2026-04-02 03:02:23',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    5500,
    0,
    0,
    5500,
    5500,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1775124939081',
    'TRX-202604-8791',
    '2026-04-02 03:15:39',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'service',
    15000,
    0,
    0,
    15000,
    15000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1779357990460',
    'TRX-202605-5898',
    '2026-05-21 17:06:30',
    'c1779357723907',
    'KPRI  LEMBEYAN',
    '08133134322',
    'u1',
    'Admin Utama',
    '',
    1584000,
    0,
    0,
    1584000,
    1584000,
    0,
    'tunai',
    'paid',
    'ID CARD KOP MART'
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1779358153481',
    'TRX-202605-3936',
    '2026-05-21 17:09:13',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    21250,
    0,
    0,
    21250,
    21250,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1780635268889',
    'TRX-202606-1953',
    '2026-06-05 11:54:28',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    5000,
    0,
    0,
    5000,
    5000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1780744682670',
    'TRX-202606-4394',
    '2026-06-06 18:18:02',
    NULL,
    'Betty Ledok',
    NULL,
    'u1',
    'Admin Utama',
    '',
    10000,
    0,
    0,
    10000,
    10000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1780789281303',
    'TRX-202606-2685',
    '2026-06-07 06:41:21',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    1750,
    0,
    0,
    1750,
    1750,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1780807034360',
    'TRX-202606-8389',
    '2026-06-07 11:37:14',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    18750,
    0,
    0,
    18750,
    18750,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1780932871652',
    'TRX-202606-6437',
    '2026-06-08 22:34:31',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    3500,
    0,
    0,
    3500,
    3500,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1781596101102',
    'TRX-202606-6375',
    '2026-06-16 14:48:20',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    18750,
    0,
    0,
    18750,
    18750,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1781596273569',
    'TRX-202606-8675',
    '2026-06-16 14:51:13',
    'c1781596247440',
    'MBAK ERNA PAUD',
    '6285895773474',
    'u1',
    'Admin Utama',
    'Cetak',
    97500,
    0,
    0,
    97500,
    97500,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1781598412885',
    'TRX-202606-2662',
    '2026-06-16 15:26:52',
    'c1781598375864',
    'ENI SULISTIANA PAUD',
    '085755632262',
    'u1',
    'Admin Utama',
    'Cetak',
    67500,
    0,
    0,
    67500,
    67500,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1781598674817',
    'TRX-202606-2766',
    '2026-06-16 15:31:14',
    'c1781596247440',
    'MBAK ERNA PAUD',
    '6285895773474',
    'u1',
    'Admin Utama',
    'Cetak',
    15000,
    0,
    0,
    15000,
    15000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782177943062',
    'TRX-202606-7176',
    '2026-06-23 08:25:42',
    NULL,
    'SDN KEDIREN 2',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    181000,
    20000,
    0,
    161000,
    161000,
    0,
    'tunai',
    'paid',
    'Print Raport 126 lbr\nFotoCopy Canon B/W 80 Undangan\nPrint Undangan Wali Epson 50 lbr\nPrint Kertas Cover Full Color Kertas Bawa Sendiri 1500\nPrint Amplop 90 PPS 58 lbr'
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782317278705',
    'TRX-202606-7201',
    '2026-06-24 23:07:58',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    38000,
    0,
    0,
    38000,
    38000,
    0,
    'tunai',
    'paid',
    'File SPJ BULAN MEI PRINT'
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782524386730',
    'TRX-202606-7234',
    '2026-06-27 08:39:46',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    5000,
    0,
    0,
    5000,
    5000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782526251173',
    'TRX-202606-3872',
    '2026-06-27 09:10:51',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    5000,
    0,
    0,
    5000,
    5000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782528225772',
    'TRX-202606-9510',
    '2026-06-27 09:43:45',
    NULL,
    'LUSI MOJOINGGIL',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    5500,
    0,
    0,
    5500,
    5500,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782556796528',
    'TRX-202606-2080',
    '2026-06-27 17:39:56',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    5000,
    0,
    0,
    5000,
    5000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782606685755',
    'TRX-202606-4761',
    '2026-06-28 07:31:25',
    NULL,
    'devi ',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    6250,
    0,
    0,
    6250,
    6250,
    0,
    'tunai',
    'paid',
    'undangan'
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782657853849',
    'TRX-202606-5591',
    '2026-06-28 21:44:13',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    12000,
    0,
    0,
    12000,
    50000,
    38000,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1782975955184',
    'TRX-202607-6910',
    '2026-07-02 14:05:54',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    6000,
    0,
    0,
    6000,
    6000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1783423950012',
    'TRX-202607-3105',
    '2026-07-07 18:32:29',
    NULL,
    'LEK PB',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    23500,
    0,
    0,
    23500,
    23500,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1783441351470',
    'TRX-202607-2519',
    '2026-07-07 23:22:31',
    NULL,
    'LISA',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    76500,
    0,
    0,
    76500,
    76500,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1783526147736',
    'TRX-202607-3638',
    '2026-07-08 22:55:47',
    NULL,
    'LISA',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    235000,
    0,
    0,
    235000,
    235000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1783692666976',
    'TRX-202607-7976',
    '2026-07-10 21:11:06',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    7250,
    0,
    0,
    7250,
    7250,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1783770249426',
    'TRX-202607-9727',
    '2026-07-11 18:44:09',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    10000,
    0,
    0,
    10000,
    10000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1783948191131',
    'TRX-202607-4219',
    '2026-07-13 20:09:50',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    36000,
    0,
    0,
    36000,
    36000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1783951574383',
    'TRX-202607-6186',
    '2026-07-13 21:06:14',
    NULL,
    'GAPOKTAN KEDIREN MAJU',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    75000,
    0,
    0,
    75000,
    75000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784028704587',
    'TRX-202607-7019',
    '2026-07-14 18:31:44',
    NULL,
    'NOVA',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    7000,
    0,
    0,
    7000,
    10000,
    3000,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784028773086',
    'TRX-202607-8686',
    '2026-07-14 18:32:52',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    5000,
    0,
    0,
    5000,
    5000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784115728632',
    'TRX-202607-4832',
    '2026-07-15 18:42:08',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    17500,
    0,
    0,
    17500,
    100000,
    82500,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784210518825',
    'TRX-202607-2100',
    '2026-07-16 21:01:58',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    10500,
    0,
    0,
    10500,
    50500,
    40000,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784212357166',
    'TRX-202607-4754',
    '2026-07-16 21:32:37',
    NULL,
    'BU MUSRIPAH TK',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    68000,
    0,
    0,
    68000,
    68000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784212454061',
    'TRX-202607-3821',
    '2026-07-16 21:34:13',
    'c1781596247440',
    'MBAK ERNA TK',
    '6285895773474',
    'u1',
    'Admin Utama',
    'Cetak',
    11000,
    0,
    0,
    11000,
    11000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784212975044',
    'TRX-202607-6902',
    '2026-07-16 21:42:54',
    NULL,
    'PAUD KEDIREN',
    'MPLS',
    'u1',
    'Admin Utama',
    'Cetak',
    105000,
    4000,
    0,
    101000,
    101000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784213031513',
    'TRX-202607-6926',
    '2026-07-16 21:43:51',
    NULL,
    'TK KEDIREN',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    120000,
    0,
    0,
    120000,
    120000,
    0,
    'tunai',
    'paid',
    'MPLS'
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784290112161',
    'TRX-202607-7030',
    '2026-07-17 19:08:31',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    1000,
    0,
    0,
    1000,
    1000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784596864021',
    'TRX-202607-5068',
    '2026-07-21 08:21:03',
    NULL,
    'RENI',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    24500,
    0,
    0,
    24500,
    24500,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784598830767',
    'TRX-202607-8607',
    '2026-07-21 08:53:50',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    4500,
    0,
    0,
    4500,
    5000,
    500,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784634306549',
    'TRX-202607-9170',
    '2026-07-21 18:45:06',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    30900,
    0,
    0,
    30900,
    50000,
    19100,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784677318010',
    'TRX-202607-9152',
    '2026-07-22 06:41:57',
    NULL,
    'bu musripah',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    13700,
    0,
    0,
    13700,
    13700,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1784730221839',
    'TRX-202607-9955',
    '2026-07-22 21:23:41',
    NULL,
    'RAIHAN JAYA ABADI',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    82200,
    0,
    0,
    82200,
    82200,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1785501947789',
    'TRX-202607-8716',
    '2026-07-31 19:45:47',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    20000,
    0,
    0,
    20000,
    50000,
    30000,
    'tunai',
    'paid',
    'Undangan Resepsi & Mbeduduk'
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1786714814890',
    'TRX-202608-9395',
    '2026-08-14 20:40:14',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    12250,
    0,
    0,
    12250,
    12250,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789917886247',
    'DP-202609-3039',
    '2026-09-20 22:24:45',
    'c1781598879393',
    'ANJAR PAUD',
    '085236606785',
    'u1',
    'Admin Utama',
    'digital_printing',
    55000,
    0,
    0,
    55000,
    55000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789917927372',
    'DP-202609-5680',
    '2026-09-20 22:25:27',
    'c1781598879393',
    'ANJAR PAUD',
    '085236606785',
    'u1',
    'Admin Utama',
    'digital_printing',
    82500,
    0,
    0,
    82500,
    82500,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789918256040',
    'DP-202609-6575',
    '2026-09-20 22:30:55',
    'c1781598879393',
    'ANJAR PAUD',
    '085236606785',
    'u1',
    'Admin Utama',
    'digital_printing',
    10000,
    0,
    0,
    10000,
    10000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789918458786',
    'DP-202609-3456',
    '2026-09-20 22:34:18',
    'c1781598879393',
    'ANJAR PAUD',
    '085236606785',
    'u1',
    'Admin Utama',
    'digital_printing',
    10000,
    0,
    0,
    10000,
    10000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789980399221',
    'TRX-202609-4876',
    '2026-09-21 15:46:38',
    NULL,
    'FIDA',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    125000,
    0,
    0,
    125000,
    140000,
    15000,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789985822016',
    'DP-202609-9758',
    '2026-09-21 17:17:01',
    'c1789917330623',
    'BUDI POLISI',
    '6285745414111',
    'u1',
    'Admin Utama',
    'digital_printing',
    100000,
    0,
    0,
    100000,
    100000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789985946207',
    'DP-202609-7022',
    '2026-09-21 17:19:05',
    'c1789917330623',
    'BUDI POLISI',
    '6285745414111',
    'u1',
    'Admin Utama',
    'digital_printing',
    55000,
    0,
    0,
    55000,
    55000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789986361025',
    'DP-202609-9503',
    '2026-09-21 17:26:00',
    'c1789917330623',
    'BUDI POLISI',
    '6285745414111',
    'u1',
    'Admin Utama',
    'digital_printing',
    165000,
    0,
    0,
    165000,
    165000,
    0,
    'tunai',
    'paid',
    NULL
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1789992257094',
    'TRX-202609-5916',
    '2026-09-21 19:04:16',
    NULL,
    'DEVI',
    '6281336498001',
    'u1',
    'Admin Utama',
    'Cetak',
    5000,
    0,
    0,
    5000,
    5000,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1790010140354',
    'TRX-202609-6627',
    '2026-09-22 00:02:20',
    NULL,
    'Umum',
    '6281336498001',
    'u1',
    'Admin Utama',
    'Cetak',
    19300,
    0,
    0,
    19300,
    19300,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1791383356252',
    'TRX-202610-9395',
    '2026-10-07 21:29:16',
    NULL,
    'Umum',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    15500,
    0,
    0,
    15500,
    15500,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1792382360809',
    'TRX-202610-2871',
    '2026-10-19 10:59:20',
    NULL,
    'MBAK RINI MI',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    538350,
    0,
    0,
    538350,
    538350,
    0,
    'tunai',
    'paid',
    ''
  );
INSERT INTO
  `transactions` (
    `id`,
    `invoice_no`,
    `date`,
    `customer_id`,
    `customer_name`,
    `customer_wa`,
    `user_id`,
    `user_name`,
    `type`,
    `subtotal`,
    `discount`,
    `tax_amount`,
    `total`,
    `paid`,
    `change_amount`,
    `payment_type`,
    `status`,
    `notes`
  )
VALUES
  (
    't1792382505137',
    'TRX-202610-7335',
    '2026-10-19 11:01:44',
    NULL,
    'MBAK RINI MI',
    NULL,
    'u1',
    'Admin Utama',
    'Cetak',
    48750,
    0,
    0,
    48750,
    48750,
    0,
    'tunai',
    'paid',
    ''
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: users
# ------------------------------------------------------------

INSERT INTO
  `users` (
    `id`,
    `name`,
    `username`,
    `password`,
    `role`,
    `is_active`,
    `created_at`
  )
VALUES
  (
    'des001',
    'SUPRIYANTO',
    'supri_desain',
    '$2a$10$6Xs4FxErARF1ENlUUJV.eOEIBt0rKGaGWt47O3Q0AyazObKuFV.DK',
    'desainer',
    1,
    '2026-03-10 12:18:43'
  );
INSERT INTO
  `users` (
    `id`,
    `name`,
    `username`,
    `password`,
    `role`,
    `is_active`,
    `created_at`
  )
VALUES
  (
    'des002',
    'Desainer',
    'desain',
    '$2a$10$/1F8DY5AVKHuQGfuGINH4.9Fs7aIdqzGg9IMYounnLY9YmLbHbfEW',
    'desainer',
    1,
    '2026-03-10 12:18:43'
  );
INSERT INTO
  `users` (
    `id`,
    `name`,
    `username`,
    `password`,
    `role`,
    `is_active`,
    `created_at`
  )
VALUES
  (
    'des1773155248207',
    'Supri',
    'supri',
    '$2a$10$Gpt3slKgpqFRnqxIPZnSi.e.KdvUF2DfZNa/r71ltP/6.oyUgC/ZW',
    'operator',
    1,
    '2026-03-10 15:07:28'
  );
INSERT INTO
  `users` (
    `id`,
    `name`,
    `username`,
    `password`,
    `role`,
    `is_active`,
    `created_at`
  )
VALUES
  (
    'u1',
    'Admin Utama',
    'admin',
    '$2a$10$sJc8EuUZHYd0PIN9PoJ7v.D8j9IyFVpmVLbqWYmgJJdjIEWgNZwWC',
    'admin',
    1,
    '2026-03-09 07:24:14'
  );
INSERT INTO
  `users` (
    `id`,
    `name`,
    `username`,
    `password`,
    `role`,
    `is_active`,
    `created_at`
  )
VALUES
  (
    'u2',
    'Kasir Depan',
    'kasir',
    '$2a$10$nJ91ov6hlHTdswjXsdvgW.lQedMkO6mOAe52HnftxW3GFd56uWTGe',
    'kasir',
    1,
    '2026-03-09 07:24:14'
  );
INSERT INTO
  `users` (
    `id`,
    `name`,
    `username`,
    `password`,
    `role`,
    `is_active`,
    `created_at`
  )
VALUES
  (
    'u3',
    'Operator Cetak',
    'operator',
    '$2a$10$vUwRgB40Xe4mamOJhZPyOuJCc3tTjLb/MN5sZcPy2hjffTudz2tR.',
    'operator',
    1,
    '2026-03-09 07:24:14'
  );
INSERT INTO
  `users` (
    `id`,
    `name`,
    `username`,
    `password`,
    `role`,
    `is_active`,
    `created_at`
  )
VALUES
  (
    'u4',
    'Teknisi Abadi',
    'teknisi',
    '$2a$10$V1At.JViIPLmIQSoxhbUM.w0BgGUHtqIsXGcNZa8gtH33gdDjsUn.',
    'teknisi',
    1,
    '2026-03-09 07:24:14'
  );

# ------------------------------------------------------------
# DATA DUMP FOR TABLE: wa_config
# ------------------------------------------------------------

INSERT INTO
  `wa_config` (`id`, `config_key`, `config_value`, `updated_at`)
VALUES
  (
    1,
    'api_url',
    'https://api.fonnte.com/send',
    '2026-03-04 21:16:18'
  );
INSERT INTO
  `wa_config` (`id`, `config_key`, `config_value`, `updated_at`)
VALUES
  (2, 'api_token', 'admin123', '2026-03-10 13:41:51');
INSERT INTO
  `wa_config` (`id`, `config_key`, `config_value`, `updated_at`)
VALUES
  (
    3,
    'template_spk_selesai',
    'Halo {nama}, pesanan *{produk}* (SPK: {spk_number}) Anda sudah selesai dan siap diambil. Sisa tagihan: *Rp {sisa_tagihan}*. Terima kasih! ?',
    '2026-03-04 21:16:18'
  );
INSERT INTO
  `wa_config` (`id`, `config_key`, `config_value`, `updated_at`)
VALUES
  (
    4,
    'template_invoice',
    'Halo {nama}, berikut invoice untuk pesanan Anda:\n\nNo. SPK: {spk_number}\nProduk: {produk}\nTotal: Rp {total}\nDP: Rp {dp}\nSisa: Rp {sisa}\n\nTerima kasih! ?',
    '2026-03-04 21:16:18'
  );
INSERT INTO
  `wa_config` (`id`, `config_key`, `config_value`, `updated_at`)
VALUES
  (
    5,
    'auto_notify_on_complete',
    'true',
    '2026-03-04 21:16:18'
  );
INSERT INTO
  `wa_config` (`id`, `config_key`, `config_value`, `updated_at`)
VALUES
  (
    7,
    'phone_number',
    '85655620979',
    '2026-03-10 13:41:51'
  );

/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;
/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
