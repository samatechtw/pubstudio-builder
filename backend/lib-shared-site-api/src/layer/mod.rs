use self::worker::WorkerMessage;
use tokio::sync::mpsc::{UnboundedReceiver, UnboundedSender};

pub mod slack_layer;
pub mod worker;

pub(crate) type ChannelSender = UnboundedSender<WorkerMessage>;
pub(crate) type ChannelReceiver = UnboundedReceiver<WorkerMessage>;
