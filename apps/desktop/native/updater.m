#import <AppKit/AppKit.h>
#import <Sparkle/Sparkle.h>

// Electron handles consent, download progress and cancellation. This process
// stays alive while Sparkle quits Foundry and replaces the application.
@interface UpdateDriver : NSObject <SPUUserDriver, SPUUpdaterDelegate>
@property (copy) NSString *feed;
@property (copy) NSString *version;
@property BOOL requestedRelaunch;
@end

@implementation UpdateDriver

- (NSString *)feedURLStringForUpdater:(SPUUpdater *)updater {
    return self.feed;
}

- (void)showUpdatePermissionRequest:(SPUUpdatePermissionRequest *)request reply:(void (^)(SUUpdatePermissionResponse *))reply {
    reply([[SUUpdatePermissionResponse alloc] initWithAutomaticUpdateChecks:NO sendSystemProfile:NO]);
}

- (void)showUpdateFoundWithAppcastItem:(SUAppcastItem *)item state:(SPUUserUpdateState *)state reply:(void (^)(SPUUserUpdateChoice))reply {
    NSURL *expected = [NSURL URLWithString:@"Foundry.dmg" relativeToURL:[NSURL URLWithString:self.feed]];
    if (![item.versionString isEqualToString:self.version] ||
        ![item.fileURL.absoluteString isEqualToString:expected.absoluteString] ||
        ![item.installationType isEqualToString:@"application"]) {
        NSLog(@"Unexpected update target");
        reply(SPUUserUpdateChoiceSkip);
        return;
    }
    reply(SPUUserUpdateChoiceInstall);
}

- (void)showUpdateNotFoundWithError:(NSError *)error acknowledgement:(void (^)(void))acknowledge {
    NSLog(@"No matching update (%ld)", (long)error.code);
    acknowledge();
}

- (void)showUpdaterError:(NSError *)error acknowledgement:(void (^)(void))acknowledge {
    NSLog(@"Update failed (%@ %ld) %@", error.domain, (long)error.code, error.localizedDescription);
    acknowledge();
}

- (void)showDownloadDidStartExtractingUpdate {
    NSLog(@"Verifying signature and extracting update");
}

- (void)showReadyToInstallAndRelaunch:(void (^)(SPUUserUpdateChoice))reply {
    // A cancellation may arrive while Sparkle is extracting the archive.
    // Only the Electron process that started this attempt can approve it.
    NSURL *url = [NSURL URLWithString:@"install" relativeToURL:[NSURL URLWithString:self.feed]];
    NSMutableURLRequest *request = [NSMutableURLRequest requestWithURL:url.absoluteURL];
    request.HTTPMethod = @"POST";
    request.timeoutInterval = 10;
    [[NSURLSession.sharedSession dataTaskWithRequest:request completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {
        BOOL approved = !error && [(NSHTTPURLResponse *)response statusCode] == 204;
        dispatch_async(dispatch_get_main_queue(), ^{
            self.requestedRelaunch = approved;
            NSLog(@"%@", approved ? @"Ready to relaunch" : @"Installation cancelled before relaunch");
            reply(approved ? SPUUserUpdateChoiceInstall : SPUUserUpdateChoiceSkip);
        });
    }] resume];
}

- (void)showInstallingUpdateWithApplicationTerminated:(BOOL)terminated retryTerminatingApplication:(void (^)(void))retry {
    NSLog(@"Installing update, application terminated = %d", terminated);
}

- (void)showUpdateInstalledAndRelaunched:(BOOL)relaunched acknowledgement:(void (^)(void))acknowledge {
    NSLog(@"Update installed, relaunched = %d", relaunched);
    acknowledge();
    exit(relaunched ? EXIT_SUCCESS : EXIT_FAILURE);
}

- (void)updater:(SPUUpdater *)updater didFinishUpdateCycleForUpdateCheck:(SPUUpdateCheck)check error:(NSError *)error {
    NSLog(@"Update cycle ended (%ld)", (long)error.code);
    // Final replacement may fail after Foundry has already quit. Reopen
    // the original app when Sparkle has left it in place.
    if (error && self.requestedRelaunch) {
        NSBundle *app = updater.hostBundle;
        for (NSRunningApplication *instance in [NSRunningApplication runningApplicationsWithBundleIdentifier:app.bundleIdentifier]) {
            if ([instance.bundleURL.URLByResolvingSymlinksInPath isEqual:app.bundleURL.URLByResolvingSymlinksInPath]) {
                exit(EXIT_FAILURE);
            }
        }
        [NSWorkspace.sharedWorkspace openApplicationAtURL:app.bundleURL
                                           configuration:NSWorkspaceOpenConfiguration.configuration
                                       completionHandler:^(NSRunningApplication *application, NSError *launchError) {
            NSLog(@"Reopening Foundry after failed installation (%ld)", (long)launchError.code);
            exit(EXIT_FAILURE);
        }];
        return;
    }
    exit(EXIT_FAILURE);
}

// Required UI callbacks for the local transfer. The renderer owns the UI.
- (void)showUserInitiatedUpdateCheckWithCancellation:(void (^)(void))cancel {}
- (void)showUpdateReleaseNotesWithDownloadData:(SPUDownloadData *)data {}
- (void)showUpdateReleaseNotesFailedToDownloadWithError:(NSError *)error {}
- (void)showDownloadInitiatedWithCancellation:(void (^)(void))cancel {}
- (void)showDownloadDidReceiveExpectedContentLength:(uint64_t)length {}
- (void)showDownloadDidReceiveDataOfLength:(uint64_t)length {}
- (void)showExtractionReceivedProgress:(double)progress {}
- (void)dismissUpdateInstallation {}

@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc != 3) return EXIT_FAILURE;
        NSURL *feed = [NSURL URLWithString:@(argv[1])];
        if (![feed.scheme isEqualToString:@"http"] || ![feed.host isEqualToString:@"127.0.0.1"]) return EXIT_FAILURE;
        NSString *helpers = @(argv[0]).stringByStandardizingPath.stringByDeletingLastPathComponent;
        NSBundle *app = [NSBundle bundleWithPath:helpers.stringByDeletingLastPathComponent.stringByDeletingLastPathComponent];
        if (!app) return EXIT_FAILURE;
        UpdateDriver *driver = [UpdateDriver new];
        driver.feed = feed.absoluteString;
        driver.version = @(argv[2]);
        SPUUpdater *updater = [[SPUUpdater alloc] initWithHostBundle:app applicationBundle:app userDriver:driver delegate:driver];
        NSError *error = nil;
        if (![updater startUpdater:&error]) {
            NSLog(@"Could not start Sparkle (%ld) %@", (long)error.code, error.localizedDescription);
            return EXIT_FAILURE;
        }
        [updater checkForUpdates];
        [[NSRunLoop currentRunLoop] run];
    }
    return EXIT_FAILURE;
}
