#import <Foundation/Foundation.h>
#include <fcntl.h>
#include <sys/stat.h>
#include <unistd.h>

// Sparkle outlives Electron. Never redirect the helper's unfiltered stderr to a log.
static void FoundryUpdateLog(NSString *event, NSString *level, NSDictionary *fields) {
    NSArray<NSString *> *args = NSProcessInfo.processInfo.arguments;
    if (args.count != 6) return;
    NSArray *levels = @[@"debug", @"info", @"warn", @"error", @"fatal"];
    if ([levels indexOfObject:level] < [levels indexOfObject:args[5]]) return;
    NSISO8601DateFormatter *format = [NSISO8601DateFormatter new];
    format.formatOptions = NSISO8601DateFormatWithInternetDateTime | NSISO8601DateFormatWithFractionalSeconds;
    format.timeZone = [NSTimeZone timeZoneForSecondsFromGMT:0];
    NSString *time = [format stringFromDate:NSDate.date];
    NSString *file = [NSString stringWithFormat:@"foundry-%@.log", [time substringToIndex:10]];
    NSString *path = [args[3] stringByAppendingPathComponent:file];
    NSMutableDictionary *record = [@{
        @"service": @"foundry", @"source": @"updater", @"pid": @(getpid()),
        @"event": event, @"level": level, @"time": time, @"traceId": args[4],
    } mutableCopy];
    [record addEntriesFromDictionary:fields];
    NSMutableData *line = [[NSJSONSerialization dataWithJSONObject:record options:0 error:nil] mutableCopy];
    if (!line) return;
    [line appendBytes:"\n" length:1];
    const int flags = O_CREAT | O_WRONLY | O_APPEND | O_NOFOLLOW | O_NONBLOCK;
    int fd = open(path.fileSystemRepresentation, flags, 0600);
    if (fd < 0 && errno == ENOENT) {
        mkdir(args[3].fileSystemRepresentation, 0700);
        fd = open(path.fileSystemRepresentation, flags, 0600);
    }
    if (fd >= 0) {
        write(fd, line.bytes, line.length);
        close(fd);
    }
}
