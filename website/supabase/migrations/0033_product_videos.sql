-- Product gallery videos (short loops) share the product-images bucket. Raise its per-file limit from the default so a 15 MB clip fits. Writes still need a server-issued signed link.
update storage.buckets set file_size_limit = 15728640 where id = 'product-images';
