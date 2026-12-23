fn main() {
    println!("cargo:rerun-if-changed=db/sites/migrations");
    println!("cargo:rerun-if-changed=db/metadata/migrations");
}
